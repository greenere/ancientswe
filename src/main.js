// Entry point: renderer, lighting, building, player, loop.
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { FinishShader, Dust } from './world/finish.js';
import { stationEnvironment } from './world/environment.js';
import { FloorReflections } from './world/reflect.js';
import { CuratorLight } from './world/curator.js';
import { buildMaterials } from './world/materials.js';
import { setMaxAnisotropy } from './world/textures.js';
import { Museum, buildArchitecture, AURA } from './world/museum.js';
import { Sky } from './world/space.js';
import { rayBox } from './world/geom.js';
import { Player } from './player/player.js';
import { Input } from './player/input.js';
import { XRRig } from './player/xr.js';
import { UI } from './ui.js';
import * as audio from './audio.js';
import { HALLS, buildHall } from './exhibits/index.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(hover: none)').matches && 'ontouchstart' in window;

// ---- renderer & scene -------------------------------------------------------------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// Render at the display's full sharpness, within a budget of about seven million pixels.
// Browser zoom changes devicePixelRatio, so it is read again on every resize.
// Dynamic resolution scales that down when frames run slow (see adaptResolution).
const DYN = { scale: 1, ceiling: 1, sum: 0, n: 0, good: 0 };
const pixelRatio = () => DYN.scale * Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(7.5e6 / (window.innerWidth * window.innerHeight)));
renderer.setPixelRatio(pixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// reflections: the station's own lit interior (environment.js); ?env=room for the old studio
if (params.get('env') === 'room') {
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
} else {
  scene.environment = stationEnvironment(renderer);
  scene.environmentIntensity = Number(params.get('envk')) || 1.6;
}

scene.add(new THREE.HemisphereLight(0xdfeaff, 0x1a1e25, 0.55));
const sun = new THREE.DirectionalLight(0xf4f8ff, 0.5);
sun.position.set(0.4, 1, 0.25);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 240);

// What is outside the windows
const sky = new Sky(renderer);
scene.add(sky.group);

// Post-processing on flat screens (WebXR renders straight to the headset, without it):
// bloom, tone mapping, edge smoothing, then the camera finish. The HDR targets are not
// multisampled: the composer gives every pass one, and resolving them all costs more than
// the rest of the frame. FXAA smooths edges instead, below Retina density only.
const useBloom = params.get('bloom') !== '0';
let composer = null, bloom = null, finish = null, fxaa = null;
if (useBloom) {
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(window.innerWidth * pr, window.innerHeight * pr, { type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.5, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  fxaa = new FXAAPass();
  composer.addPass(fxaa);
  finish = new ShaderPass(FinishShader);
  finish.uniforms.uRes.value.set(canvas.width, canvas.height);
  composer.addPass(finish);
  fxaa.enabled = renderer.getPixelRatio() < 1.6;
}

// Polished decks mirror the light strips (flat screens only; ?refl=0 turns it off)
const reflections = new FloorReflections(renderer, scene);
reflections.enabled = params.get('refl') !== '0';
reflections.setSize(canvas.width, canvas.height);

// A soft spotlight, with a real shadow, that fades up on the exhibit you approach
const curator = new CuratorLight(scene, renderer);

// Dust in the air around the visitor
const dust = new Dust();
scene.add(dust.points);

// ---- museum ---------------------------------------------------------------------
buildMaterials();
const museum = new Museum(scene);
const player = new Player(camera, museum);
scene.add(player.rig);
const ui = new UI(museum);
const ctx = { scene, museum, player, audio, ui, renderer, camera };

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function build() {
  const halls = HALLS.map((def) => museum.hall(def));
  buildArchitecture(museum);
  for (let i = 0; i < halls.length; i++) {
    $('loadmsg').textContent = `Excavating ${halls[i].title}…`;
    $('loadbar').style.width = `${Math.round(((i + 1) / halls.length) * 100)}%`;
    await nextFrame();
    buildHall(halls[i], ctx);
  }
  museum.finalize();
  CuratorLight.prepare(museum);
  // pre-compile shaders so the first steps don't stutter
  renderer.compile(scene, camera);
}

// ---- inspection raycast -------------------------------------------------------------
function findTarget(origin, dir, maxDist = 4.2) {
  let best = null, bestD = maxDist;
  for (const ex of museum.exhibits) {
    if (!ex.hit || ex.center.distanceToSquared(origin) > 196) continue;
    for (const b of [ex.hit, ex.hitPlacard]) {
      if (!b) continue;
      let d = rayBox(b, origin, dir, maxDist);
      if (d < 0) continue;
      if (d === 0) d = maxDist * 0.95; // standing inside the box
      if (d < bestD) { bestD = d; best = ex; }
    }
  }
  if (!best) return null;
  for (const w of museum.occluders) {
    const d = rayBox(w, origin, dir, bestD);
    if (d >= 0 && d < bestD) return null;
  }
  return best;
}

// ---- state machine ---------------------------------------------------------------
let state = 'loading';
let target = null;
let input = null;
let xrRig = null;
let lastHall = null;
const seenHalls = new Set();

function setOverlay(show, resume = false) {
  $('intro').classList.toggle('hidden', !show);
  $('hud').classList.toggle('hidden', show);
  $('enter').textContent = resume ? 'Resume' : 'Enter the Museum';
}

function play() {
  audio.initAudio();
  setOverlay(false);
  state = 'playing';
  input.enabled = true;
  if (!isTouch) input.lock();
}

function openPanel(ex) {
  if (!ex) return;
  state = 'panel';
  ui.openPanel(ex, ctx);
  if (ex.sound) audio.play(ex.sound);
  ex.onInspect?.(ex, ctx);
  if (!isTouch) input.unlock();
}

function closePanel(relock = true) {
  ui.closePanel();
  state = 'playing';
  if (!isTouch && relock) {
    input.lock();
    setTimeout(() => { if (state === 'playing' && !input.locked && !renderer.xr.isPresenting) pause(); }, 350);
  }
}

function pause() {
  state = 'paused';
  setOverlay(true, true);
}

function wireInput() {
  input = new Input(canvas, player);
  input.handlers.inspect = (e) => {
    if (state === 'panel') {
      // let keys typed into widgets through; only E/Enter on the page itself closes
      if (e && e.type === 'keydown' && document.activeElement && $('panel').contains(document.activeElement) && document.activeElement !== $('panel-close')) return;
      closePanel();
    } else if (state === 'playing' && target) openPanel(target);
  };
  input.handlers.tap = () => { if (state === 'playing' && target) openPanel(target); };
  input.handlers.map = () => { if (state !== 'panel') ui.cycleMap(); };
  // mute (N, the speaker button, or the chip on the title card) and music (B, the note)
  const syncSound = () => {
    const off = audio.isMuted(), mus = audio.musicEnabled();
    $('snd').textContent = off ? 'unmute' : 'mute';
    $('mus').textContent = mus ? 'on' : 'off';
    $('opt-mute').textContent = off ? 'Sound off' : 'Sound on';
    $('opt-music').textContent = mus ? 'Music on' : 'Music off';
    for (const id of ['btn-mute', 'opt-mute']) { $(id).classList.toggle('off', off); $(id).setAttribute('aria-pressed', String(off)); }
    for (const id of ['btn-music', 'opt-music']) { $(id).classList.toggle('off', !mus || off); $(id).setAttribute('aria-pressed', String(!mus)); }
    $('btn-mute').setAttribute('aria-label', off ? 'Unmute' : 'Mute');
  };
  const toggleMute = () => { audio.toggleMute(); syncSound(); };
  const toggleMusic = () => { audio.toggleMusic(); syncSound(); };
  input.handlers.sound = toggleMute;
  input.handlers.music = toggleMusic;
  for (const [id, fn] of [['btn-mute', toggleMute], ['opt-mute', toggleMute], ['btn-music', toggleMusic], ['opt-music', toggleMusic]]) {
    $(id).addEventListener('click', (e) => { e.stopPropagation(); fn(); e.currentTarget.blur(); });
  }
  syncSound();
  input.handlers.lockChange = (locked) => {
    if (!locked && state === 'playing' && !isTouch && !renderer.xr.isPresenting) pause();
  };
  ui.onClose = () => closePanel();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && state === 'panel') {
      const inWidget = document.activeElement && $('p-widget').contains(document.activeElement);
      if (!inWidget) closePanel();
    }
  });
  $('tap-examine').addEventListener('click', () => { if (target) openPanel(target); });
  $('enter').addEventListener('click', play);
}

async function setupVR() {
  if (!navigator.xr) return;
  let ok = false;
  try { ok = await navigator.xr.isSessionSupported('immersive-vr'); } catch { ok = false; }
  if (!ok) return;
  const btn = VRButton.createButton(renderer, { optionalFeatures: ['local-floor', 'bounded-floor'] });
  $('vr-slot').appendChild(btn);
  renderer.xr.addEventListener('sessionstart', () => { audio.initAudio(); setOverlay(false); state = 'playing'; if (input) input.enabled = true; });
  renderer.xr.addEventListener('sessionend', () => pause());
}

// Hide halls the visitor cannot see into. Walls are opaque, so a hall is only
// visible through its own door: the door must be near and inside the view.
const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
function cullHalls(p, cam) {
  const here = museum.hallAt(p.x, p.z);
  const inRoom = here && !here.custom;
  cam.updateMatrixWorld();
  projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  const ownDoorSeen = !inRoom || frustum.intersectsBox(here.doorBox);
  for (const h of museum.halls) {
    let vis;
    if (h === here || h.custom) vis = true;
    else if (renderer.xr.isPresenting) vis = h.doorBox.distanceToPoint(p) < 34;
    else vis = ownDoorSeen && h.doorBox.distanceToPoint(p) < 40 && frustum.intersectsBox(h.doorBox);
    h.group.visible = vis;
  }
}

// ---- main loop ------------------------------------------------------------------------
let lastT = performance.now(), elapsed = 0;
const eye = new THREE.Vector3(), look = new THREE.Vector3();

function tick() {
  const now = performance.now();
  const frame = (now - lastT) / 1000, dt = Math.min(0.05, frame);
  lastT = now;
  adaptResolution(frame);
  elapsed += dt;
  const t = elapsed;
  const vr = renderer.xr.isPresenting;

  if (vr) xrRig.update(dt);
  else if (state === 'playing') {
    const a = input.axes();
    player.update(dt, a, a.run);
  }

  if (!vr && state === 'playing') {
    player.eye(eye); player.dir(look);
    target = findTarget(eye, look);
    ui.setPrompt(target, isTouch);
  } else if (!vr) ui.setPrompt(null);

  // hall arrival banner
  const p = player.rig.position;
  const h = museum.hallAt(p.x, p.z);
  if (h && h !== lastHall) {
    lastHall = h;
    audio.setZone(h.id);
    if (!(h.quiet && seenHalls.has(h))) {
      if (state !== 'loading') { ui.showHall(h); if (seenHalls.size > 0) audio.play('chime'); }
      seenHalls.add(h);
    }
  }

  cullHalls(p, camera);
  player.eye(eye);
  sky.update(eye, t);
  AURA.eye.value.copy(eye);
  dust.update(eye, t, camera, canvas.height);
  curator.update(dt, eye, museum, target);
  if (finish) finish.uniforms.uTime.value = t;

  for (const ex of museum.updaters) {
    if (ex.always || (ex.center && ex.center.distanceToSquared(p) < 900)) ex.update(t, dt, ex, ctx);
  }
  if (state !== 'loading') ui.drawMap(p.x, p.z, player.yaw);
  if (!vr) reflections.render(camera, 1);
  if (composer && !vr) composer.render(dt);
  else renderer.render(scene, camera);
}

function applySize() {
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer?.setPixelRatio(renderer.getPixelRatio());
  composer?.setSize(window.innerWidth, window.innerHeight);
  finish?.uniforms.uRes.value.set(canvas.width, canvas.height);
  if (fxaa) fxaa.enabled = renderer.getPixelRatio() < 1.6;
  reflections.setSize(canvas.width, canvas.height);
}

window.addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return; // the headset sets its own size
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applySize();
});

// Dynamic resolution: when frames run slow, render fewer pixels (down to 60% of the
// display's density), so motion stays smooth and only the picture softens. It climbs back
// when there is headroom, but never to a level that has already proved too slow.
function adaptResolution(frame) {
  if (renderer.xr.isPresenting || state !== 'playing' || frame > 0.25 || params.get('dyn') === '0') return;
  DYN.sum += frame; DYN.n++;
  if (DYN.sum < 1.5) return;
  const avg = DYN.sum / DYN.n;
  DYN.sum = 0; DYN.n = 0;
  let next = DYN.scale;
  if (avg > 1 / 45) {
    DYN.ceiling = Math.min(DYN.ceiling, DYN.scale * 0.97);
    next = Math.max(0.6, DYN.scale * 0.85);
    DYN.good = 0;
  } else if (avg < 1 / 56 && ++DYN.good >= 3) {
    next = Math.min(DYN.ceiling, DYN.scale * 1.1);
    DYN.good = 0;
  }
  if (Math.abs(next - DYN.scale) > 0.02) { DYN.scale = next; applySize(); }
}

// ---- boot ---------------------------------------------------------------------------
(async () => {
  wireInput();
  await nextFrame();
  await build();
  player.place(museum.spawn.x, museum.spawn.z, museum.spawn.yaw);
  player.onStep = (v) => audio.footstep(v);
  xrRig = new XRRig(renderer, player, scene, museum, findTarget);
  xrRig.onSelectExhibit = (ex) => { if (ex.sound) audio.play(ex.sound); };
  $('loading').classList.add('hidden');
  $('start-actions').classList.remove('hidden');
  state = 'intro';
  setupVR();
  // ?at=x,z,yaw  jumps straight in (handy for screenshots and sharing a spot)
  if (params.has('at')) {
    const [x, z, yaw = 0] = params.get('at').split(',').map(Number);
    player.place(x, z, yaw);
    if (params.has('pitch')) player.look(0, -Number(params.get('pitch')));
    setOverlay(false);
    state = 'playing';
    input.enabled = true;
  }
  renderer.setAnimationLoop(tick);
  window.__museum = { museum, player, renderer, scene, openPanel, findTarget };
})();
