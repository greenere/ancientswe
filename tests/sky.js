import * as THREE from 'three';
import { tr } from '../src/i18n/locale.js';

// Measure the rendered silhouette independently of lighting, the station and HUD.
// The stereographic image of the planet's tangent cone is a circle. Test the
// actual vertex program against its expected centre and radius in camera space.
export function checkMars({ renderer, sky } = window.__museum) {
  const w = 640, h = 284;
  const target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const scene = new THREE.Scene(), planet = sky.planet.clone();
  scene.add(planet);
  const camera = new THREE.PerspectiveCamera(70, w/h, .05, 240);
  const pixels = new Uint8Array(w * h * 4);
  const previous = renderer.getRenderTarget(), lens = sky.orbitLens.value;
  const bg = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  const sin = sky.planetR / sky.planetD, cos = Math.sqrt(1 - sin*sin);
  const samples = [[.5, 2.5, .42], [1.1, 2.5, .42], [.5, 1.9, .2], [.75, 4.2, .8],
    [.825, 5.73 - 1.06, .39, .045], [.7, 2.5, .08, -.055]];
  let worst = 0;
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    sky.orbitLens.value = true;
    for (const [zoom, yaw, elevation, shift = 0] of samples) {
      camera.rotation.set(-elevation, yaw, 0, 'YXZ');
      camera.zoom = zoom;
      camera.setViewOffset(w, h, 0, shift * h, w, h);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
      const dir = planet.position.clone().normalize().applyQuaternion(camera.quaternion.clone().invert());
      const k = h * camera.projectionMatrix.elements[5] / (cos - dir.z);
      const cx = w/2 + k*dir.x, cy = h*(.5 + shift) + k*dir.y, radius = k*sin;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const delta = Math.hypot(x+.5-cx, y+.5-cy) - radius;
        const inside = pixels[4*(y*w+x)+3] > 0;
        if (inside !== (delta <= 0)) worst = Math.max(worst, Math.abs(delta));
      }
    }
  } finally {
    renderer.setRenderTarget(previous);
    renderer.setClearColor(bg, alpha);
    sky.orbitLens.value = lens;
    target.dispose();
  }
  // Allow subpixel error from the triangulated sphere.
  if (worst > 1.5) throw Error('Mars silhouette differs by ' + worst.toFixed(2) + ' pixels');
  return { views: samples.length, maxErrorPx: worst };
}

// Start at the entrance or pause screen with all dialogs closed.
export async function checkStationPreview({ renderer, sky, player } = window.__museum) {
  const turn = document.getElementById('station-turn');
  const reset = document.getElementById('station-reset');
  const motion = document.getElementById('motion');
  const paused = document.querySelector('#enter span').textContent === tr('Resume visit');
  if (!turn.clientWidth) throw Error('Open the entrance or pause screen first.');
  // SwiftShader can take longer than a timer interval to produce one frame.
  // For motion, wait for a real draw. For stillness, give the loop a chance
  // to draw even when the browser would service a timer before its next frame.
  const frame = (ready = () => true) => new Promise((resolve, reject) => {
    let id = requestAnimationFrame(poll);
    const timeout = setTimeout(() => {
      cancelAnimationFrame(id);
      reject(Error('Station preview did not advance within 15 seconds'));
    }, 15000);
    function poll() {
      if (!ready()) { id = requestAnimationFrame(poll); return; }
      clearTimeout(timeout);
      resolve();
    }
  });
  const observeIdle = () => {
    const end = performance.now() + 250;
    return frame(() => performance.now() >= end);
  };
  const canvas = renderer.domElement;
  const pose = () => [...player.rig.position.toArray(), player.yaw, player.pitch, player.camera.position.y].join();
  const start = pose();
  if (!reset.hidden) reset.click();
  await frame();
  const home = sky.group.position.clone();
  const reduced = motion.checked;
  try {
    turn.click();
    await frame();
    if (canvas.parentNode.id !== 'station-frame' || !sky.orbitLens.value) throw Error('Exterior camera inactive');
    const eye = sky.group.position.clone();
    turn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await frame();
    if (eye.y >= sky.group.position.y) throw Error('Tilt did not raise the camera');
    if (!motion.checked) motion.click();
    const lastDraw = renderer.info.render.frame;
    await observeIdle();
    if (lastDraw !== renderer.info.render.frame) throw Error('Reduced motion keeps rendering while idle');
    motion.click();
    const angle = sky.planet.rotation.y;
    const pole = () => new THREE.Vector3(0, 1, 0).applyQuaternion(sky.planet.quaternion);
    const axis = pole(), camera = sky.group.position.clone();
    if (paused) await observeIdle();
    else await frame(() => renderer.info.render.frame !== lastDraw);
    if ((sky.planet.rotation.y === angle) !== paused) {
      throw Error(paused ? 'Mars rotated while paused' : 'Mars did not rotate after a new preview frame');
    }
    if (axis.distanceTo(pole()) > 1e-6 || !camera.equals(sky.group.position)) throw Error('Pole or camera drift');
  } finally {
    if (motion.checked !== reduced) motion.click();
    reset.click();
    await frame();
  }
  if (pose() !== start) throw Error('Preview moved the visitor');
  if (!home.equals(sky.group.position) || !reset.hidden) throw Error('Preview failed to reset');
  if (renderer.getContext().getError()) throw Error('WebGL error after preview');
  return { posePreserved: true, reducedMotion: true, rotating: !paused };
}
