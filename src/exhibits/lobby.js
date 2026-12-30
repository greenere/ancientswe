// The Atrium of Origins: the statue, Note G, a Difference Engine fragment, and
// the museum's welcome texts.
import * as THREE from 'three';
import { M, glow } from '../world/materials.js';
import { put, box, cyl, plane, block, figure, crt, keyboard, mug, rbox, framedPanel, contactShadow, label, bench } from '../world/props.js';
import { SIDES, phi, ngon } from '../world/geom.js';
import { canvasTexture, FONT, drawWrapped, carvedTexture, textTexture, screenTexture } from '../world/textures.js';

export function build(hall, ctx) {
  const g = hall.group;

  // ---- Title in light above the gate to the Ring ----------------------------------
  const title = canvasTexture(2400, 420, (c, w) => {
    c.textAlign = 'center';
    c.fillStyle = '#eef8ff';
    c.font = `500 136px ${FONT.display}`;
    c.letterSpacing = '26px';
    c.fillText('MUSEUM OF ANCIENT', w / 2, 150);
    c.fillText('SOFTWARE ENGINEERING', w / 2, 310);
    c.font = `500 46px ${FONT.display}`;
    c.letterSpacing = '20px';
    c.fillStyle = '#8fd8ff';
    c.fillText('ORBITAL ARCHIVE · THE HUMAN ERA OF CODE · 1843 – c. 2031 CE', w / 2, 400);
  });
  const tm = new THREE.MeshBasicMaterial({ map: title, transparent: true, depthWrite: false, color: new THREE.Color(1.35, 1.35, 1.35) });
  put(g, plane(13.5, 2.36, tm), 0, 6.75, -10.56);

  statue(hall);
  noteG(hall);
  differenceEngine(hall);
  welcomeWall(hall);
  directory(hall, ctx);
  helloRosetta(hall);

  // planters and benches facing the south windows
  for (const [x, z] of [[-12.7, 4.0], [12.7, 4.0], [12.7, 0.2]]) plant(g, x, z);
  for (const x of [-5.4, 5.4]) {
    put(g, bench(2.4), x, 0, 6.6, 0, Math.PI, 0);
    hall.localCollider(x, 6.6, 2.5, 0.65);
  }
  // arrival point: just inside the south windows, facing the gate
  const sp = hall.toWorld(0, 8.2);
  ctx.museum.spawn = { x: sp.x, z: sp.z, yaw: 0 };
}

function plant(g, x, z) {
  const p = new THREE.Group();
  put(p, cyl(0.42, 0.36, 0.62, M.shell, 32), 0, 0.31, 0);
  put(p, cyl(0.43, 0.43, 0.02, glow(0x8fd8ff, 2), 32), 0, 0.05, 0);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = put(p, new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leaf), Math.cos(a) * 0.22, 1.0 + (i % 3) * 0.25, Math.sin(a) * 0.22);
    s.scale.set(1, 1.4, 1);
  }
  put(p, new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), leaf), 0, 1.6, 0);
  p.add(contactShadow(1.4, 1.4, 0.4));
  put(g, p, x, 0, z);
}

// ---- The statue -------------------------------------------------------------------
function statue(hall) {
  const s = new THREE.Group();
  // stepped round pedestal
  put(s, cyl(1.9, 2.0, 0.25, M.marble, 48), 0, 0.125, 0);
  put(s, cyl(1.65, 1.7, 0.5, M.marble, 48), 0, 0.5, 0);
  const ens = new THREE.Group();
  ens.position.y = 0.75;
  ens.scale.setScalar(1.3);
  s.add(ens);
  const mat = M.marble;
  // chair
  block(ens, 0.48, 0.06, 0.46, mat, 0, 0.44, -0.02);
  block(ens, 0.46, 0.5, 0.05, mat, 0, 0.5, -0.26).rotation.x = -0.12;
  put(ens, cyl(0.03, 0.03, 0.42, mat, 10), 0, 0.22, -0.02);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    limbBox(ens, mat, Math.cos(a) * 0.25, Math.sin(a) * 0.25 - 0.02);
  }
  // desk
  block(ens, 1.3, 0.05, 0.7, mat, 0, 0.72, 0.65);
  for (const x of [-0.6, 0.6]) block(ens, 0.05, 0.72, 0.64, mat, x, 0, 0.65);
  // the figure, hunched toward the screen
  const fig = figure('sitType', mat);
  ens.add(fig);
  // keyboard, monitor, mug: all carved
  const kb = keyboard({ w: 0.44, d: 0.15, caseMat: mat, keyMat: mat });
  put(ens, kb, 0, 0.77, 0.52);
  const mon = crt({ tex: screenTexture(['x'], { w: 8, h: 8 }), w: 0.42, body: mat, depth: 0.3 });
  mon.userData.screen.material = mat;
  put(mon, box(0.33, 0.25, 0.005, mat), 0, mon.userData.h * 0.53, 0.04);
  put(ens, mon, 0, 0.77, 0.72, 0, Math.PI, 0);
  const cup = mug(mat);
  put(ens, cup, 0.42, 0.77, 0.6);
  // plinth inscription
  const ins = carvedTexture([{ t: 'HOMO PROGRAMMANS', size: 70 }, { t: 'after an unknown original, c. 2020 CE', size: 38, font: FONT.serif, weight: 'italic 400' }], { w: 1024, h: 256, base: [236, 232, 224], seed: 4 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.705, 1.705, 0.3, 48, 1, true, -0.55, 1.1), new THREE.MeshStandardMaterial({ map: ins, roughness: 0.4 }));
  put(s, band, 0, 0.5, 0, 0, 0, 0);

  hall.add({
    id: 'statue',
    object: s,
    pos: [0, 0],
    rot: 0.7,
    placard: { x: 2.3, z: 1.6, rot: -0.3 },
    title: 'Homo Programmans',
    date: 'Marble, after an unknown original, c. 2020 CE',
    provenance: 'Commissioned for the Atrium, 2791 CE',
    short: 'The archetypal ancient engineer: seated, hunched, inches from the glass, one hand never far from the coffee.',
    long: [
      'This life-size figure reconstructs the working posture of the human software engineer, the most common pose recorded in surviving images of the period: seated, shoulders forward, face lit by the screen.',
      'Every element of the tableau is attested in the archaeological record. The <em>keyboard</em> (Hall II) was the engineer\'s only instrument. The <em>monitor</em> was where code lived. The <em>mug</em>, found at nearly every excavated workstation, held coffee, which this museum considers a primary input of the profession.',
      'The sculptor chose to leave the screen blank. We do not know what this engineer was writing. It is the same thing we do not know about almost all of them.',
      'NOTE: Children frequently ask why the figure does not simply tell the computer what it wants. That is the question this entire museum exists to answer.',
    ],
  });
}

function limbBox(parent, mat, x, z) {
  const m = put(parent, box(0.04, 0.03, 0.26, mat), x / 2, 0.03, z / 2 - 0.01);
  m.rotation.y = Math.atan2(x, z);
}

// ---- Note G -----------------------------------------------------------------------
function noteG(hall) {
  const lect = new THREE.Group();
  block(lect, 0.5, 0.05, 0.42, M.darkWood, 0, 0, 0);
  put(lect, box(0.08, 1.0, 0.08, M.darkWood), 0, 0.55, 0);
  const top = new THREE.Group();
  top.position.set(0, 1.08, 0);
  top.rotation.x = -0.42;
  lect.add(top);
  put(top, box(0.66, 0.03, 0.48, M.darkWood), 0, 0, 0);
  const left = canvasTexture(512, 700, (c, w, h) => {
    c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b241a';
    c.font = `italic 24px ${FONT.serif}`;
    c.textAlign = 'center';
    c.fillText('Sketch of the Analytical Engine', w / 2, 60);
    c.font = `20px ${FONT.serif}`;
    c.fillText('invented by Charles Babbage', w / 2, 90);
    c.font = `600 34px ${FONT.serif}`;
    c.fillText('NOTE G.', w / 2, 160);
    c.textAlign = 'left';
    c.font = `19px ${FONT.serif}`;
    drawWrapped(c, 'The Analytical Engine has no pretensions whatever to originate any thing. It can do whatever we know how to order it to perform. It can follow analysis; but it has no power of anticipating any analytical relations or truths.', 40, 210, w - 80, 28);
    drawWrapped(c, 'We will terminate these Notes by following up in detail the steps through which the engine could compute the Numbers of Bernoulli.', 40, 450, w - 80, 28);
    c.font = `italic 18px ${FONT.serif}`;
    c.textAlign = 'center';
    c.fillText('— A.A.L., 1843', w / 2, 640);
  });
  const right = canvasTexture(512, 700, (c, w, h) => {
    c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#3a3024'; c.lineWidth = 1.2;
    const cols = [30, 70, 130, 230, 360, 482];
    c.font = `600 13px ${FONT.serif}`; c.fillStyle = '#2b241a';
    const heads = ['No.', 'Op.', 'Variables', 'Receiving', 'Indication of change'];
    heads.forEach((t, i) => c.fillText(t, cols[i] + 4, 52));
    for (let r = 0; r <= 24; r++) { c.beginPath(); c.moveTo(30, 62 + r * 24); c.lineTo(482, 62 + r * 24); c.stroke(); }
    for (const x of cols) { c.beginPath(); c.moveTo(x, 34); c.lineTo(x, 62 + 24 * 24); c.stroke(); }
    c.font = `14px ${FONT.serif}`;
    const ops = ['×', '−', '+', '÷', '÷', '−', '+', '×', '÷', '×', '+', '−'];
    for (let r = 0; r < 24; r++) {
      const op = ops[r % ops.length];
      c.fillText(String(r + 1), 36, 79 + r * 24);
      c.fillText(op, 92, 79 + r * 24);
      c.fillText(`¹V${(r % 6) + 1} ${op} ¹V${(r % 4) + 2}`, 136, 79 + r * 24);
      c.fillText(`¹V${(r % 9) + 4}`, 260, 79 + r * 24);
      c.fillText(`¹V${(r % 6) + 1} = ¹V${(r % 6) + 1}`, 366, 79 + r * 24);
    }
    c.font = `italic 16px ${FONT.serif}`;
    c.fillText('Diagram for the computation by the Engine of the Numbers of Bernoulli', 34, 22);
  });
  const pm = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  const lp = put(top, plane(0.3, 0.41, pm(left)), -0.155, 0.02, 0, -Math.PI / 2, 0, 0); lp.rotation.y = 0.06;
  const rp = put(top, plane(0.3, 0.41, pm(right)), 0.155, 0.02, 0, -Math.PI / 2, 0, 0); rp.rotation.y = -0.06;
  put(top, box(0.62, 0.02, 0.44, M.paper), 0, 0.008, 0);
  const v = new THREE.Group();
  v.add(lect);
  hall.add({
    id: 'note-g', object: v, pos: [-11.6, 2.0], rot: Math.PI / 2,
    title: 'Note G',
    date: 'Ada Lovelace, 1843 CE',
    provenance: 'Facsimile; original published in Taylor\'s Scientific Memoirs, London',
    short: 'Widely regarded as the first published computer program, written for a machine that was never built.',
    long: [
      'In 1843 Augusta Ada King, Countess of Lovelace, translated an Italian paper about Charles Babbage\'s proposed Analytical Engine, then added notes three times longer than the paper itself. The last, <em>Note G</em>, contains a table of steps for computing Bernoulli numbers on the engine.',
      'It is commonly called the first computer program. It had a bug: in step four, two variables appear in the wrong order. The machine it targeted was never built, so the bug was never triggered. Historians consider this the purest form of the software engineering condition: code that has never run, and therefore has never failed.',
      'Lovelace also saw past arithmetic. The engine, she wrote, "might act upon other things besides number" and might compose music. She was right, about two centuries before it mattered.',
      'NOTE: Her remark that the engine "has no pretensions whatever to originate any thing" was quoted in debates about machine creativity for almost two hundred years. The visitors of our era may judge it for themselves.',
    ],
  });
}

// ---- Difference Engine fragment -------------------------------------------------
function differenceEngine(hall) {
  const e = new THREE.Group();
  block(e, 0.9, 0.08, 0.65, M.darkWood, 0, 0, 0);
  block(e, 0.8, 0.04, 0.55, M.brass, 0, 0.08, 0);
  const digitTex = canvasTexture(1024, 64, (c, w, h) => {
    c.fillStyle = '#b8913f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3d2a0c'; c.font = `600 40px ${FONT.serif}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) c.fillText(String(i), (i + 0.5) * (w / 10), h / 2 + 2);
  });
  const wheelMat = [new THREE.MeshStandardMaterial({ map: digitTex, metalness: 0.9, roughness: 0.3 }), M.brass, M.brass];
  const wheels = [];
  for (let col = 0; col < 3; col++) {
    const x = (col - 1) * 0.26;
    for (const zx of [-0.17, 0.17]) put(e, cyl(0.012, 0.012, 1.2, M.steel, 8), x + zx * 0.2, 0.72, zx);
    put(e, cyl(0.014, 0.014, 1.2, M.steel, 8), x, 0.72, 0);
    for (let r = 0; r < 6; r++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 40), wheelMat);
      w.position.set(x, 0.24 + r * 0.17, 0);
      w.rotation.y = Math.random() * Math.PI * 2;
      e.add(w);
      wheels.push(w);
    }
  }
  block(e, 0.8, 0.03, 0.55, M.brass, 0, 1.3, 0);
  for (const [x, z] of [[-0.37, -0.25], [0.37, -0.25], [-0.37, 0.25], [0.37, 0.25]]) put(e, cyl(0.015, 0.015, 1.22, M.brass, 10), x, 0.71, z);
  const obj = new THREE.Group();
  const pl = new THREE.Group();
  block(pl, 1.0, 0.5, 0.75, M.plinthBody, 0, 0, 0);
  pl.add(e); e.position.y = 0.5;
  obj.add(pl);
  put(obj, box(0.96, 1.45, 0.71, M.glass), 0, 0.5 + 0.725, 0);
  hall.add({
    id: 'difference-engine', object: obj, pos: [-5.8, -7.4], rot: 0.55,
    title: 'Difference Engine, Trial Portion',
    date: 'Design by Charles Babbage, 1832 CE (reconstruction)',
    provenance: 'Reconstructed from period drawings',
    short: 'A column of brass wheels that adds by turning. The machine that Note G\'s engine was meant to surpass.',
    long: [
      'Before electricity, computation was mechanical. Babbage\'s Difference Engine was designed to calculate mathematical tables by the method of finite differences, using columns of toothed brass wheels each engraved with the digits 0 to 9.',
      'Only a small trial portion was ever assembled in his lifetime. A complete engine was finally built from his drawings in 1991, and it worked.',
      'The wheels on display turn slowly. The engine never needed to be programmed in the later sense; its single algorithm was cast in metal. Software as a separate, rewritable thing would wait for the Analytical Engine, and then for another century.',
    ],
    update(t, dt) { for (let i = 0; i < wheels.length; i++) wheels[i].rotation.y += dt * 0.15 * (1 + (i % 6) * 0.3); },
  });
}

// ---- Welcome wall -----------------------------------------------------------------
function welcomeWall(hall) {
  const tex = canvasTexture(1600, 1100, (c, w, h) => {
    c.fillStyle = '#060d16'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(140,220,255,0.025)'; c.fillRect(0, y, w, 1); }
    c.fillStyle = '#8fd8ff'; c.fillRect(0, 0, w, 10);
    c.font = `500 30px ${FONT.display}`;
    c.letterSpacing = '12px';
    c.fillText('BEFORE THE SYNTHESIS', 80, 100);
    c.letterSpacing = '0px';
    c.fillStyle = '#f2f7fa';
    c.font = `500 74px ${FONT.display}`;
    c.fillText('They wrote it all by hand.', 80, 200);
    c.font = `33px ${FONT.sans}`;
    c.fillStyle = 'rgba(214,232,240,0.92)';
    let y = 290;
    for (const p of [
      'For about two hundred years, every instruction a computer followed was written by a human being, character by character. They called it programming, then software engineering, and at its height tens of millions of people did it for a living.',
      'They worked in teams and alone, in offices and bedrooms, mostly at night. They argued about tabs and spaces. They invented rituals to estimate how long things would take, and were wrong in remarkably consistent ways.',
      'Then, over a single generation, the machines learned to write code themselves, and the craft passed into history.',
      'Ten halls ring the Core of this station. Walk the Ring clockwise; the light in the floor shows the way.',
    ]) y = drawWrapped(c, p, 80, y, w - 160, 46) + 26;
  });
  const obj = new THREE.Group();
  put(obj, box(5.0, 3.46, 0.06, M.frame), 0, 2.75, 0.03);
  put(obj, plane(4.9, 3.36, new THREE.MeshBasicMaterial({ map: tex })), 0, 2.75, 0.062);
  for (const y of [1.0, 4.5]) put(obj, box(5.0, 0.025, 0.02, glow(0x8fd8ff, 2.2)), 0, y, 0.07);
  hall.add({
    id: 'welcome', object: obj, pos: [-10.71, -5.66], rot: 1.0, wall: true, collide: false, placard: 'none',
    title: 'Before the Synthesis', date: 'Welcome to the museum',
    provenance: 'Museum of Ancient Software Engineering, founded 2791 CE',
    short: 'An introduction to the collection.',
    long: [
      'Welcome. This museum preserves the material culture of human software engineering, from Ada Lovelace\'s Note G (1843) to the last hand-written lines of production code in the early 2030s.',
      'The archive is built in the shape of the machines it remembers. Ten halls are arranged like the cores of a processor around <strong>the Ring</strong>, a corridor whose floor carries the dates of the field and a line of travelling light. Each hall is devoted to one part of the ancient craft: the machines, the languages, the bugs, the rituals, the late nights. Along the Ring\'s inner glass, opposite each hall, stands one artifact of <strong>the Long Handover</strong>, the parallel story of how the work passed to machines. At the centre, reached by a bridge after the tenth hall, floats <strong>the Core</strong>.',
      'The station keeps a high orbit around Mars. The view south from this atrium looks down on the planet\'s dayside, and Phobos crosses the starboard windows. The lights on the night side are the settlements.',
      'Approach any artifact and examine it to read the curator\'s notes. Some objects respond to visitors. The yellow duck in Hall IV is reported to be a good listener.',
      'NOTE: Many of these objects were mass-produced and thrown away by the millions. Their survival is accidental: found in attics, landfill strata and the drawers of retired engineers who could not bring themselves to throw them out.',
    ],
  });
}

// ---- Directory: the station plan ---------------------------------------------------
function directory(hall, ctx) {
  const halls = ctx.museum.halls.filter((h) => h.num);
  const tex = canvasTexture(1400, 1000, (c, w, h) => {
    c.fillStyle = '#060d16'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(140,220,255,0.025)'; c.fillRect(0, y, w, 1); }
    c.fillStyle = '#8fd8ff'; c.fillRect(0, 0, w, 10);
    c.font = `500 26px ${FONT.display}`; c.letterSpacing = '12px';
    c.fillText('VISITOR GUIDE', 60, 76);
    c.letterSpacing = '0px';
    c.fillStyle = '#f2f7fa'; c.font = `500 54px ${FONT.display}`;
    c.fillText('The Station', 60, 140);
    // the plan, north up: ring, halls as cores, the Core in the middle
    const cx = 470, cy = 560, k = 9.2;
    const P = (x, z) => [cx + x * k, cy + z * k];
    const poly = (pts) => { c.beginPath(); pts.forEach(([x, z], i) => { const [px, py] = P(x, z); if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); };
    poly(ngon(27.25)); c.fillStyle = 'rgba(127,227,255,0.08)'; c.fill(); c.strokeStyle = 'rgba(127,227,255,0.7)'; c.lineWidth = 2; c.stroke();
    poly(ngon(21.25)); c.fillStyle = '#060d16'; c.fill(); c.stroke();
    poly(ngon(9)); c.fillStyle = 'rgba(240,217,168,0.25)'; c.fill(); c.strokeStyle = '#f0d9a8'; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#f0d9a8'; c.font = `500 20px ${FONT.display}`; c.fillText('THE CORE', ...P(0, 0));
    for (const hh of halls) {
      const a = phi(hh.slot), r = 34;
      const [px, py] = P(Math.sin(a) * r, Math.cos(a) * r);
      c.fillStyle = hh.accent + '55'; c.fillRect(px - 34, py - 34, 68, 68);
      c.strokeStyle = hh.accent; c.strokeRect(px - 34, py - 34, 68, 68);
      c.fillStyle = '#f2f7fa'; c.font = `500 30px ${FONT.display}`; c.fillText(hh.roman, px, py);
    }
    const [ax, ay] = P(0, 37);
    c.fillStyle = 'rgba(143,216,255,0.3)'; c.fillRect(ax - 60, ay - 40, 120, 80);
    c.fillStyle = '#8fd8ff'; c.font = `500 18px ${FONT.display}`; c.fillText('YOU ARE HERE', ax, ay);
    // legend
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    let y = 230;
    for (const hh of halls) {
      c.fillStyle = hh.accent; c.font = `500 34px ${FONT.display}`; c.fillText(hh.roman, 900, y);
      c.fillStyle = '#f2f7fa'; c.font = `500 28px ${FONT.display}`; c.fillText(hh.title, 980, y - 6);
      c.fillStyle = 'rgba(190,214,226,0.75)'; c.font = `19px ${FONT.sans}`; c.fillText(hh.era, 980, y + 20);
      y += 68;
    }
    c.fillStyle = 'rgba(190,214,226,0.8)'; c.font = `22px ${FONT.sans}`;
    c.fillText('Walk the Ring clockwise. The Core is reached by the bridge after Hall X.', 60, h - 40);
  });
  const k = new THREE.Group();
  put(k, box(3.9, 2.84, 0.06, M.frame), 0, 2.55, 0.03);
  put(k, plane(3.8, 2.714, new THREE.MeshBasicMaterial({ map: tex })), 0, 2.55, 0.062);
  for (const y of [1.1, 4.0]) put(k, box(3.9, 0.025, 0.02, glow(0x8fd8ff, 2.2)), 0, y, 0.07);
  hall.add({
    id: 'directory', object: k, pos: [10.71, -5.66], rot: -1.0, wall: true, collide: false, placard: 'none',
    title: 'Visitor Guide', date: 'Plan of the station',
    short: 'Where everything is.',
    long: [
      'The archive is laid out like a processor. Ten halls sit around the Ring like the cores of a chip around its bus, arranged chronologically and by theme. Walk the Ring clockwise from the gate to visit them in order.',
      'The Core floats inside the Ring, across a gap of open space. Its bridge leaves the Ring opposite Hall X.',
      'Press <kbd>M</kbd> at any time to cycle the floor plan in the corner of your view.',
    ],
  });
}

// ---- The Rosetta Stone of Hello, World -------------------------------------------
function helloRosetta(hall) {
  const s = new THREE.Group();
  const tex = carvedTexture([
    { t: 'HELLO, WORLD', size: 60, color: 'rgba(40,34,28,0.9)' },
    { t: '', lh: 30 },
    { t: 'main( ) {', size: 40, font: FONT.mono, weight: '500' },
    { t: '  printf("hello, world\\n");', size: 40, font: FONT.mono, weight: '500' },
    { t: '}', size: 40, font: FONT.mono, weight: '500', lh: 90 },
    { t: '(print "Hello, World")', size: 40, font: FONT.mono, weight: '500', lh: 90 },
    { t: 'DISPLAY \'HELLO, WORLD\'.', size: 40, font: FONT.mono, weight: '500', lh: 90 },
    { t: 'print("Hello, World!")', size: 40, font: FONT.mono, weight: '500', lh: 90 },
    { t: 'console.log("Hello, World!");', size: 40, font: FONT.mono, weight: '500' },
  ], { w: 1024, h: 1400, base: [92, 88, 86], color: 'rgba(225,220,210,0.85)', seed: 21 });
  const geo = new THREE.BoxGeometry(1.5, 2.05, 0.38);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4c4947, roughness: 0.75 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const stone = new THREE.Mesh(geo, [stoneMat, stoneMat, stoneMat, stoneMat, face, stoneMat]);
  put(s, stone, 0, 0.35 + 1.025, 0);
  block(s, 1.8, 0.35, 0.7, M.plinthDark, 0, 0, 0);
  hall.add({
    id: 'rosetta', object: s, pos: [5.8, -7.4], rot: -0.55,
    title: 'The Rosetta Stone of Hello, World',
    date: 'Composite stele, inscriptions 1972 – 2015 CE',
    provenance: 'Assembled by the museum from attested texts',
    short: 'The same greeting in five tongues. Nearly every ancient engineer\'s first program printed these two words.',
    long: [
      'The first program written in almost any ancient language did one thing: it printed <code>hello, world</code>. The tradition is usually traced to Brian Kernighan\'s tutorial for the B language (1972) and to <em>The C Programming Language</em> (1978), whose first example is carved at the top of this stele.',
      'Below it, the same message in Lisp, COBOL, Python and JavaScript. Like the original Rosetta Stone, the repeated text let later scholars align and decode languages whose grammar had otherwise been lost.',
      'For a human learning a new language, seeing those two words appear was proof that the whole toolchain worked: editor, compiler, linker, operating system. It was a small greeting at the start of a long conversation.',
    ],
  });
}
