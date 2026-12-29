// HALL IV: The Hunt (debugging)
import * as THREE from 'three';
import { M, screenMat } from '../world/materials.js';
import { put, box, cyl, sph, plane, block, plinth, caseOnPlinth, rbox, framedPanel, limb } from '../world/props.js';
import { canvasTexture, FONT, textTexture, drawWrapped, screenTexture } from '../world/textures.js';

export function build(hall, ctx) {
  firstBug(hall);
  duck(hall);
  stackTrace(hall);
  y2k(hall);
  printDebugging(hall);
  worksOnMyMachine(hall);
  heisenbug(hall, ctx);
  breakpoint(hall);
}

// ---- The first bug -----------------------------------------------------------------
function firstBug(hall) {
  const { group, top } = caseOnPlinth(0.9, 0.65, 1.0, 0.3);
  const page = (draw) => canvasTexture(600, 800, (g, w, h) => {
    g.fillStyle = '#efe6cc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,120,170,0.35)'; g.lineWidth = 1;
    for (let y = 70; y < h; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(190,60,60,0.4)'; g.beginPath(); g.moveTo(80, 0); g.lineTo(80, h); g.stroke();
    draw(g, w, h);
  });
  const hand = (g, lines, y0 = 96) => {
    g.fillStyle = '#23283a'; g.font = `24px ${FONT.hand}`;
    lines.forEach(([t, txt], i) => { g.fillText(t, 14, y0 + i * 34); g.fillText(txt, 92, y0 + i * 34); });
  };
  const left = page((g) => hand(g, [['9/9', ''], ['0800', 'Anctan started'], ['1000', '"  stopped - anctan ✓'], ['', '13" sc (033) MP-MC'], ['', '(033) PRO 2  2.130476415'], ['', 'conct  2.130676415'], ['', 'Relays 6-2 in 033 failed'], ['', 'special speed test'], ['', 'In relay   Relays changed'], ['1100', 'Started Cosine Tape (Sine check)'], ['1525', 'Started Mult + Adder Test.']]));
  const right = page((g, w) => {
    hand(g, [['1545', 'Relay #70 Panel F'], ['', '(moth) in relay.'], ['', ''], ['', ''], ['', ''], ['', ''], ['', 'First actual case of bug'], ['', '      being found.'], ['1630', 'Antangent started.'], ['1700', 'closed down.']]);
    // tape
    g.fillStyle = 'rgba(240,235,200,0.75)';
    g.fillRect(150, 160, 330, 40); g.fillRect(150, 268, 330, 40);
    // the moth
    g.save(); g.translate(315, 232);
    g.fillStyle = '#5b4632';
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(s * 52, -8, 60, 30, s * -0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(s * 38, 22, 38, 20, s * 0.35, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#3a2b1d'; g.beginPath(); g.ellipse(0, 4, 9, 34, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3a2b1d'; g.lineWidth = 2;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(s * 12, -52, s * 24, -58); g.stroke(); }
    g.restore();
  });
  const pm = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  put(top, box(0.62, 0.025, 0.42, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.7 })), 0, 0.0125, 0);
  put(top, plane(0.29, 0.39, pm(left)), -0.15, 0.027, 0, -Math.PI / 2, 0, 0.0);
  put(top, plane(0.29, 0.39, pm(right)), 0.15, 0.027, 0, -Math.PI / 2, 0, 0.0);
  hall.add({
    id: 'first-bug', object: group, pos: [-4.6, -4.6], rot: 0.3,
    title: 'The First Bug', date: 'Harvard Mark II logbook, 9 September 1947 CE (facsimile)',
    provenance: 'Original preserved in a national museum of the period',
    short: '"First actual case of bug being found." A moth, taped into the logbook of a relay computer.',
    long: [
      'On 9 September 1947, operators of the Harvard Mark II, an electromechanical computer, traced a malfunction to Relay #70 in Panel F. Wedged inside was a moth. They removed it, taped it into the logbook, and wrote: "First actual case of bug being found."',
      'The joke depended on the word already being in use. Engineers had called defects "bugs" since at least the 1870s; Thomas Edison used it in his letters. What the moth gave the profession was its founding story, and Grace Hopper, who worked on the Mark II team, told it for the rest of her life.',
      'From then on, every error in every program was a bug, and removing them was <em>debugging</em>. By most estimates it consumed more of an engineer\'s working life than writing code did.',
    ],
  });
}

// ---- The rubber duck -----------------------------------------------------------------
function duck(hall) {
  const o = new THREE.Group();
  put(o, cyl(0.42, 0.46, 1.05, M.plinth, 40), 0, 0.525, 0);
  put(o, cyl(0.44, 0.44, 0.03, M.brass, 40), 0, 1.065, 0);
  const d = new THREE.Group();
  d.position.y = 1.08;
  d.scale.setScalar(1.6);
  o.add(d);
  const y = M.rubberYellow;
  const body = put(d, sph(0.12, y, 32, 24), 0, 0.09, 0); body.scale.set(1.15, 0.8, 1);
  const tail = put(d, sph(0.05, y, 16, 12), -0.12, 0.13, 0); tail.scale.set(1, 1.3, 0.8);
  put(d, sph(0.075, y, 28, 20), 0.07, 0.21, 0);
  const beak = put(d, sph(0.04, M.orange, 16, 12), 0.14, 0.2, 0); beak.scale.set(1.3, 0.45, 0.9);
  for (const s of [-1, 1]) {
    put(d, sph(0.011, M.blackPlastic, 12, 8), 0.12, 0.235, s * 0.035);
    put(d, sph(0.004, M.whitePlastic, 8, 6), 0.128, 0.239, s * 0.035);
    const wing = put(d, sph(0.05, y, 16, 12), -0.01, 0.1, s * 0.1); wing.scale.set(1.4, 0.6, 0.4);
  }
  hall.add({
    id: 'duck', object: o, pos: [0, -1.4], rot: -Math.PI / 2 + 0.6,
    title: 'Rubber Duck', date: 'Debugging companion, popularised 1999 CE',
    provenance: 'Found on approximately one desk in five',
    short: 'Explain your code to the duck, line by line, and the bug will reveal itself. The duck never needed to answer.',
    long: [
      '<em>Rubber duck debugging</em> was described in a 1999 book on programming practice: an engineer carried a rubber duck and, when stuck, explained the code to it, line by line. Somewhere in the explanation, the error became obvious.',
      'It worked. Forcing yourself to say out loud what each line does exposes the gap between what you meant and what you wrote. Colleagues were often used for the same purpose, and frequently said nothing either.',
      'The museum\'s duck is available for consultation. It is an excellent listener.',
      'NOTE: Some scholars argue that the duck was the first non-human member of a software team. The museum takes no position.',
    ],
    widget: duckWidget,
    sound: 'quack',
  });
}

function duckWidget(el, ctx) {
  el.innerHTML = '<h3>Explain your bug to the duck</h3><textarea id="dk" rows="3" placeholder="It should return the user, but it returns null because..."></textarea><button id="dk-go">Explain</button><div class="duck-log" id="dk-log"></div>';
  const log = el.querySelector('#dk-log');
  let n = 0;
  const say = (cls, t) => { const p = document.createElement('div'); p.className = cls; p.textContent = t; log.appendChild(p); log.scrollTop = 1e6; };
  el.querySelector('#dk-go').addEventListener('click', () => {
    const ta = el.querySelector('#dk');
    const t = ta.value.trim();
    if (!t) return;
    say('you', '“' + t + '”');
    ta.value = '';
    n++;
    setTimeout(() => {
      ctx.audio.play('quack');
      const replies = ['🦆 …', '🦆 Quack.', '🦆 (tilts head)', '🦆 …quack?'];
      say('duck', replies[Math.min(n - 1, replies.length - 1)]);
      if (n >= 3 || /\b(because|should|but|wait|oh)\b/i.test(t)) setTimeout(() => say('duck', '(Halfway through your explanation, you see the problem. The duck accepts no credit.)'), 900);
    }, 700);
  });
}

// ---- The stack trace -----------------------------------------------------------------
function stackTrace(hall) {
  const lines = [
    'Exception in thread "main" java.lang.NullPointerException:',
    '  Cannot invoke "Customer.getName()" because',
    '  "order.customer" is null',
    '    at shop.orders.OrderService.findOrder(OrderService.java:42)',
    '    at shop.orders.OrderController.show(OrderController.java:88)',
    '    at jdk.internal.reflect.NativeMethodAccessorImpl.invoke0(Native Method)',
    '    at jdk.internal.reflect.NativeMethodAccessorImpl.invoke(...:77)',
    '    at jdk.internal.reflect.DelegatingMethodAccessorImpl.invoke(...:43)',
    '    at java.lang.reflect.Method.invoke(Method.java:568)',
    '    at org.springframework.web.method.support.InvocableHandlerMethod',
    '        .doInvoke(InvocableHandlerMethod.java:205)',
    '    at org.springframework.web.method.support.InvocableHandlerMethod',
    '        .invokeForRequest(InvocableHandlerMethod.java:150)',
    '    at org.springframework.web.servlet.mvc.method.annotation',
    '        .ServletInvocableHandlerMethod.invokeAndHandle(...:117)',
    '    at org.springframework.web.servlet.mvc.method.annotation',
    '        .RequestMappingHandlerAdapter.invokeHandlerMethod(...:895)',
    '    at org.springframework.web.servlet.DispatcherServlet',
    '        .doDispatch(DispatcherServlet.java:1072)',
    '    at org.springframework.web.servlet.FrameworkServlet',
    '        .processRequest(FrameworkServlet.java:1006)',
    '    at javax.servlet.http.HttpServlet.service(HttpServlet.java:764)',
    '    at org.apache.catalina.core.ApplicationFilterChain',
    '        .internalDoFilter(ApplicationFilterChain.java:227)',
    '    at org.apache.catalina.core.ApplicationFilterChain',
    '        .doFilter(ApplicationFilterChain.java:162)',
    '    at org.springframework.web.filter.RequestContextFilter',
    '        .doFilterInternal(RequestContextFilter.java:100)',
    '    at org.springframework.web.filter.OncePerRequestFilter',
    '        .doFilter(OncePerRequestFilter.java:117)',
    '    at org.apache.catalina.core.StandardWrapperValve',
    '        .invoke(StandardWrapperValve.java:197)',
    '    at org.apache.catalina.core.StandardContextValve',
    '        .invoke(StandardContextValve.java:97)',
    '    at org.apache.catalina.connector.CoyoteAdapter',
    '        .service(CoyoteAdapter.java:360)',
    '    at org.apache.coyote.http11.Http11Processor',
    '        .service(Http11Processor.java:399)',
    '    at org.apache.tomcat.util.net.NioEndpoint$SocketProcessor',
    '        .doRun(NioEndpoint.java:1789)',
    '    at java.util.concurrent.ThreadPoolExecutor.runWorker(...:1136)',
    '    at java.lang.Thread.run(Thread.java:833)',
    'Caused by: java.lang.IllegalStateException: customer not loaded',
    '    at shop.orders.OrderRepository.lambda$find$0(...:31)',
    '    ... 147 more',
  ];
  const tex = canvasTexture(760, 3000, (g, w, h) => {
    g.fillStyle = '#f5f1e6'; g.fillRect(0, 0, w, h);
    g.font = `19px ${FONT.mono}`;
    lines.forEach((l, i) => {
      g.fillStyle = i < 3 || l.startsWith('Caused') ? '#b3261e' : l.includes('shop.') ? '#1d3f8a' : '#3a3833';
      g.fillText(l, 16, 50 + i * 60);
    });
  });
  const o = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.85, 5.2, 1, 40);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setZ(i, Math.sin(y * 1.7) * 0.05 + 0.15); }
  geo.computeVertexNormals();
  put(o, new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })), 0, 3.0, 0);
  put(o, cyl(0.035, 0.035, 1.0, M.darkMetal, 12), 0, 5.6, 0.15, 0, 0, Math.PI / 2);
  // paper pooling on the floor
  for (let i = 0; i < 5; i++) {
    const p = put(o, cyl(0.12 + i * 0.02, 0.12 + i * 0.02, 0.85, M.paper, 20, true), 0.0 + i * 0.05, 0.14 + i * 0.012, 0.45 + i * 0.16, 0, 0, Math.PI / 2);
    p.scale.set(1, 1, 0.5);
  }
  hall.add({
    id: 'stack-trace', object: o, pos: [-7.84, -2.4], rot: Math.PI / 2, wall: true, collide: false,
    placard: { wall: true, x: 0.95, y: 1.45, z: 0.03 },
    title: 'The Stack Trace', date: 'Printed in full, c. 2019 CE',
    provenance: 'One exception from one request on one afternoon',
    short: 'When a program crashed it listed every function it had been inside. The useful line was usually the first. Or the forty-third.',
    long: [
      'When a program failed, it often printed a <em>stack trace</em>: the chain of function calls it had been in at the moment of death, innermost first. Engineers learned to read them the way trackers read footprints.',
      'Modern systems were built from so many layers of frameworks that a single error produced a scroll like this one, two metres of machinery the engineer had never written. The art was finding the two or three lines, here printed in blue, that belonged to your own code.',
      'Note the final line: <code>... 147 more</code>. The scroll is abridged. The full text, the curators estimate, would reach the floor of the hall below.',
    ],
  });
}

// ---- Y2K -------------------------------------------------------------------------------
function y2k(hall) {
  const flap = (text, red) => canvasTexture(1600, 360, (g, w, h) => {
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
    const cw = 72, gap = 10, x0 = (w - text.length * (cw + gap)) / 2;
    g.font = `600 92px ${FONT.mono}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const x = x0 + i * (cw + gap);
      if (ch === ' ') continue;
      g.fillStyle = '#222428'; g.fillRect(x, 70, cw, 150);
      g.fillStyle = red && i < 4 ? '#ff5a4f' : '#f2ede2'; g.fillText(ch, x + cw / 2, 147);
      g.fillStyle = '#0a0a0b'; g.fillRect(x, 143, cw, 4);
    }
    g.fillStyle = '#8a857c'; g.font = `30px ${FONT.sans}`;
    g.fillText(red ? 'SYSTEM DATE   (stored as two digits: "00")' : 'SYSTEM DATE   (stored as two digits: "99")', w / 2, 300);
  });
  const a = flap('1999-12-31 23:59:59', false), b = flap('1900-01-01 00:00:00', true);
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: a, emissiveIntensity: 0.9, roughness: 0.4 });
  const o = new THREE.Group();
  put(o, box(4.1, 1.0, 0.12, M.blackPlastic), 0, 2.1, 0.06);
  put(o, plane(4.0, 0.9, mat), 0, 2.1, 0.121);
  hall.add({
    id: 'y2k', object: o, pos: [0, -8.84], wall: true, collide: false,
    placard: { wall: true, x: 2.55, y: 1.35, z: 0.03 },
    title: 'The Millennium Bug', date: 'Y2K, 1 January 2000 CE',
    provenance: 'Split-flap display, reconstructed',
    short: 'Programs stored years as two digits to save memory. At midnight on 31 December 1999, the year "99" would become "00": 1900.',
    long: [
      'In the 1960s and 70s memory was expensive, so programs recorded years as two digits: <code>99</code> for 1999. Engineers assumed their code would be replaced long before the century turned. It was not. By the late 1990s, banks, power grids, airlines and governments were running on software that would believe, at midnight, that it was the year 1900.',
      'The repair effort, called Y2K remediation, was one of the largest coordinated engineering projects in history. Retired COBOL programmers were brought back to read code they had written thirty years earlier. Estimates of the worldwide cost run to hundreds of billions of dollars.',
      'Midnight came, and almost nothing happened. The public concluded the danger had been exaggerated. The engineers concluded that this was what success looked like. It was a lesson the profession would learn repeatedly: when maintenance works, nobody notices.',
      'NOTE: A similar problem awaits clocks that count seconds from 1970 in 32 bits. They overflow on 19 January 2038. The museum\'s records of that date are incomplete.',
    ],
    update(t) { const want = (t % 6) > 4.2 ? b : a; if (mat.emissiveMap !== want) { mat.emissiveMap = want; mat.needsUpdate = true; } },
  });
}

// ---- Print debugging ----------------------------------------------------------------
function printDebugging(hall) {
  const lines = [
    ['printf("here\\n");', '#e9e4d8'],
    ['printf("here 2\\n");', '#e9e4d8'],
    ['printf("HERE??\\n");', '#e9e4d8'],
    ['System.out.println("x = " + x);', '#e9e4d8'],
    ['console.log("why");', '#e9e4d8'],
    ['console.log("WHY");', '#e9e4d8'],
    ['print("got here")', '#e9e4d8'],
    ['print("not here???")', '#e9e4d8'],
    ['console.log("asdfasdf");', '#e9e4d8'],
    ['// TODO remove debug prints', '#8a857c'],
  ];
  const tex = canvasTexture(1100, 900, (g, w, h) => {
    g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h);
    g.font = `40px ${FONT.mono}`;
    lines.forEach(([t, c], i) => { g.fillStyle = c; g.fillText(t, 60, 100 + i * 78); });
  });
  const o = new THREE.Group();
  put(o, framedPanel(2.2, 1.8, tex, { frame: M.trim }), 0, 1.85, 0.03);
  hall.add({
    id: 'print', object: o, pos: [7.84, -3.0], rot: -Math.PI / 2, wall: true, collide: false,
    placard: { wall: true, x: -1.65, y: 1.4, z: 0.03 },
    title: 'Here, Here 2, HERE??', date: 'Print-statement debugging, 1950s – 2031 CE',
    provenance: 'Composite of lines recovered from production code',
    short: 'The most widely used debugging tool was not a debugger. It was printing a message and seeing whether it appeared.',
    long: [
      'Sophisticated debuggers existed for almost the whole era. Most engineers, most of the time, did something simpler: they added a line that printed a message, ran the program, and looked to see whether the message appeared. If "here" printed and "here 2" did not, the bug was between them.',
      'The messages grew more emotional as the night went on. Archaeologists find them fossilised in production code everywhere, left behind by engineers who swore they would remove them before committing.',
      'The final line on this panel is the most common comment in the corpus. It is almost never followed by the removal of anything.',
    ],
  });
}

// ---- Works on my machine ---------------------------------------------------------------
function worksOnMyMachine(hall) {
  const o = plinth(0.8, 0.7, 0.7);
  const pc = new THREE.Group();
  pc.position.y = 0.7;
  o.add(pc);
  block(pc, 0.22, 0.48, 0.46, M.beige, 0, 0, 0);
  for (let i = 0; i < 3; i++) put(pc, box(0.17, 0.045, 0.005, M.beigeDark), 0, 0.4 - i * 0.06, 0.232);
  put(pc, box(0.1, 0.012, 0.005, M.blackPlastic), 0, 0.22, 0.232);
  put(pc, cyl(0.012, 0.012, 0.01, M.beigeDark, 12), 0.05, 0.08, 0.232, Math.PI / 2);
  put(pc, sph(0.005, new THREE.MeshBasicMaterial({ color: 0x46ff6a, toneMapped: false }), 8, 6), -0.05, 0.08, 0.233);
  // the seal
  const sealTex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a6a1c'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 30, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#5c450f'; g.textAlign = 'center';
    g.font = `700 52px ${FONT.serif}`; g.fillText('WORKS ON', w / 2, 210); g.fillText('MY MACHINE', w / 2, 280);
    g.font = `italic 30px ${FONT.serif}`; g.fillText('certified', w / 2, 340);
    g.font = `48px ${FONT.serif}`; g.fillText('★ ★ ★', w / 2, 140);
  });
  const seal = new THREE.Group();
  put(seal, cyl(0.1, 0.1, 0.008, new THREE.MeshStandardMaterial({ map: sealTex, metalness: 0.6, roughness: 0.35 }), 40), 0, 0, 0, Math.PI / 2, Math.PI / 2, 0);
  for (const s of [-1, 1]) put(seal, box(0.04, 0.12, 0.004, M.red), s * 0.03, -0.11, -0.004, 0, 0, s * 0.25);
  put(pc, seal, 0, 0.3, 0.24);
  hall.add({
    id: 'works-on-my-machine', object: o, pos: [4.6, -4.6], rot: -0.3,
    title: 'Works on My Machine', date: 'Certification seal and workstation, c. 2005 CE',
    provenance: 'The machine in question',
    short: 'The engineer\'s classic defence. The code ran perfectly here; elsewhere, it did not.',
    long: [
      'Software behaved differently on different computers: other versions of libraries, other settings, other files lying around. A program that ran flawlessly on its author\'s machine could fail at once on a colleague\'s, or in production.',
      '"Works on my machine" was the engineer\'s reflexive reply to a bug report, and became the profession\'s most famous excuse. Teams printed mock certificates like this one, half as a joke, half as a warning.',
      'The eventual solution was to stop shipping code and start shipping machines: the whole environment, packed into a <em>container</em>. Visitors will find the containers in Hall IX.',
    ],
  });
}

// ---- The Heisenbug -----------------------------------------------------------------
function heisenbug(hall, ctx) {
  const { group, top } = caseOnPlinth(0.6, 0.6, 1.0, 0.55);
  const mat = new THREE.MeshStandardMaterial({ color: 0x3fd0a0, metalness: 0.8, roughness: 0.2, transparent: true, opacity: 1, emissive: 0x0a4a3a, emissiveIntensity: 0.6 });
  const bug = new THREE.Group();
  bug.position.y = 0.22;
  const b = put(bug, sph(0.07, mat, 24, 16), 0, 0, 0); b.scale.set(1.4, 0.7, 1);
  put(bug, sph(0.04, mat, 16, 12), 0.1, 0.01, 0);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const x = -0.04 + i * 0.045;
    limb(bug, [x, 0, s * 0.05], [x + 0.02, -0.06, s * 0.12], 0.006, mat, 6);
    limb(bug, [x + 0.02, -0.06, s * 0.12], [x + 0.03, -0.12, s * 0.14], 0.005, mat, 6);
  }
  for (const s of [-1, 1]) limb(bug, [0.13, 0.02, s * 0.015], [0.2, 0.09, s * 0.06], 0.004, mat, 6);
  top.add(bug);
  const v = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3();
  hall.add({
    id: 'heisenbug', object: group, pos: [-4.4, 0.4], rot: 0.3,
    title: 'Heisenbug', date: 'Specimen, c. 1985 – 2031 CE',
    provenance: 'Observed only indirectly',
    short: 'A bug that disappears when you try to look at it. Try looking directly at this one.',
    long: [
      'Named after the physicist Werner Heisenberg, a <em>heisenbug</em> was a defect that vanished or changed when someone tried to study it. Adding a print statement, attaching a debugger or simply running the program more slowly altered its timing just enough to hide the fault.',
      'They lived mostly in programs that did several things at once, where the order of events changed from run to run. Engineers spent weeks hunting them, and often fixed them by accident.',
      'Their relatives included the <em>Bohrbug</em>, solid and reproducible; the <em>Mandelbug</em>, so complex it seemed chaotic; and the <em>Schrödinbug</em>, which only began to fail after someone read the code and realised it never should have worked.',
      'NOTE: The specimen in this case is real. It is simply shy.',
    ],
    update(t, dt, ex) {
      ctx.player.eye(eye); ctx.player.dir(dir);
      bug.getWorldPosition(v);
      const to = v.sub(eye);
      const dist = to.length();
      const watched = dist < 9 && to.normalize().dot(dir) > 0.985;
      const target = watched ? 0 : 1;
      mat.opacity += (target - mat.opacity) * Math.min(1, dt * (watched ? 10 : 1.5));
      bug.visible = mat.opacity > 0.02;
      bug.rotation.y = Math.sin(t * 0.8) * 0.6;
    },
  });
}

// ---- The breakpoint ----------------------------------------------------------------------
function breakpoint(hall) {
  const o = new THREE.Group();
  block(o, 1.4, 0.12, 0.5, M.plinthDark, 0, 0, 0);
  const tex = canvasTexture(900, 1100, (g, w, h) => {
    g.fillStyle = '#1e1f24'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26282e'; g.fillRect(0, 0, 130, h);
    const code = ['function total(cart) {', '  let sum = 0;', '  for (const item of cart.items) {', '    sum += item.price * item.qty;', '  }', '  if (cart.coupon) {', '    sum = sum - cart.coupon.amount;', '  }', '  return sum.toFixed(2);', '}', '', 'total(myCart);'];
    g.font = `34px ${FONT.mono}`;
    code.forEach((l, i) => {
      const y = 120 + i * 78;
      g.fillStyle = '#5c5f66'; g.textAlign = 'right'; g.fillText(String(37 + i), 110, y);
      g.textAlign = 'left'; g.fillStyle = i === 6 ? '#ffffff' : '#c9ccd3'; g.fillText(l, 160, y);
    });
    g.fillStyle = 'rgba(255,214,90,0.16)'; g.fillRect(130, 120 + 6 * 78 - 44, w, 64);
  });
  const slab = new THREE.Group();
  put(slab, box(1.25, 1.55, 0.1, M.blackPlastic), 0, 0, 0);
  put(slab, plane(1.2, 1.5, screenMat(tex, 0.9)), 0, 0, 0.051);
  // the red dot and the current-line arrow, in relief
  const lineY = 0.75 - (120 + 6 * 78 - 10) / 1100 * 1.5;
  put(slab, cyl(0.045, 0.045, 0.04, new THREE.MeshStandardMaterial({ color: 0xe0362f, roughness: 0.25, emissive: 0x5a0806, emissiveIntensity: 0.6 }), 32), -0.56, lineY, 0.07, Math.PI / 2);
  const arrow = new THREE.Shape();
  arrow.moveTo(0, 0.03); arrow.lineTo(0.05, 0.03); arrow.lineTo(0.05, 0.055); arrow.lineTo(0.1, 0); arrow.lineTo(0.05, -0.055); arrow.lineTo(0.05, -0.03); arrow.lineTo(0, -0.03);
  put(slab, new THREE.Mesh(new THREE.ExtrudeGeometry(arrow, { depth: 0.02, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffd65a, emissive: 0x5a4400 })), -0.53, lineY, 0.09);
  slab.position.y = 0.12 + 0.82;
  o.add(slab);
  hall.add({
    id: 'breakpoint', object: o, pos: [4.4, 0.4], rot: -0.3,
    title: 'The Breakpoint', date: 'Interactive debuggers, 1960s – 2031 CE',
    provenance: 'Relief after a debugging session, line 43',
    short: 'Click beside a line, and the program would freeze there so you could look inside. The red dot meant "stop here".',
    long: [
      'A <em>debugger</em> let an engineer run a program one step at a time and inspect every variable along the way. The fundamental gesture was the <em>breakpoint</em>: a mark beside a line, drawn as a red dot, that told the machine to pause when it got there.',
      'Here the program has stopped at line 43, marked by the yellow arrow, just before subtracting a coupon. An engineer would now hover over <code>sum</code>, discover it was a string rather than a number, and say something unprintable.',
      'Stepping through code line by line was slow, absorbing work. Some engineers loved it. Many preferred to print "here" (see the opposite wall).',
    ],
  });
}
