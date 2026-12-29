// HALL III: The Tongues (programming languages and their quarrels)
import * as THREE from 'three';
import { M } from '../world/materials.js';
import { put, box, cyl, sph, plane, block, plinth, caseOnPlinth, vitrine, torus } from '../world/props.js';
import { canvasTexture, FONT, textTexture, carvedTexture, drawWrapped, rng } from '../world/textures.js';

export function build(hall) {
  wallOfTongues(hall);
  semicolon(hall);
  tabsSpaces(hall);
  nullCase(hall);
  parenJar(hall);
  regexFrieze(hall);
  esoteric(hall);
}

const LANGS = [
  ['FORTRAN', 1957, 'John Backus, IBM', 'DO 10 I = 1, 10'],
  ['LISP', 1958, 'John McCarthy', '(defun sq (x) (* x x))'],
  ['COBOL', 1959, 'CODASYL; Grace Hopper', 'ADD 1 TO WS-COUNT.'],
  ['BASIC', 1964, 'Kemeny & Kurtz', '10 PRINT "HI": GOTO 10'],
  ['C', 1972, 'Dennis Ritchie', 'while (*d++ = *s++);'],
  ['Smalltalk', 1972, 'Alan Kay et al.', "Transcript show: 'Hi'."],
  ['SQL', 1974, 'Chamberlin & Boyce', 'SELECT * FROM users;'],
  ['C++', 1985, 'Bjarne Stroustrup', 'std::cout << "hi";'],
  ['Perl', 1987, 'Larry Wall', 'print if /^\\d+$/;'],
  ['Haskell', 1990, 'a committee', 'map (*2) [1..10]'],
  ['Python', 1991, 'Guido van Rossum', 'print("hi")'],
  ['Java', 1995, 'James Gosling', 'public static void main'],
  ['JavaScript', 1995, 'Brendan Eich', '[] + {}  // "[object Object]"'],
  ['Go', 2009, 'Griesemer, Pike, Thompson', 'go func() { ch <- 1 }()'],
  ['Rust', 2015, 'Graydon Hoare et al.', 'fn main() { println!("hi"); }'],
];

function wallOfTongues(hall) {
  const o = new THREE.Group();
  const cols = 5, w = 1.05, h = 0.64, gx = 1.16, gy = 0.74;
  const slate = new THREE.MeshStandardMaterial({ color: 0x3c3d40, roughness: 0.8 });
  LANGS.forEach(([name, year, who, code], i) => {
    const c = i % cols, r = (i / cols) | 0;
    const tex = carvedTexture([
      { t: name, size: 76, font: FONT.serif, weight: '600' },
      { t: `${year} · ${who}`, size: 30, font: FONT.serif, weight: 'italic 400', lh: 74 },
      { t: code, size: 30, font: FONT.mono, weight: '500' },
    ], { w: 640, h: 390, base: [70, 71, 74], color: 'rgba(232,226,214,0.92)', seed: 30 + i, lineH: 80 });
    const tab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [slate, slate, slate, slate, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), slate]);
    put(o, tab, (c - 2) * gx, 3.0 - r * gy, 0.06);
  });
  hall.add({
    id: 'tongues', object: o, pos: [0, -8.84], wall: true, collide: false,
    placard: { wall: true, x: 3.4, y: 1.0, z: 0.03 },
    title: 'The Wall of Tongues', date: '15 of nearly 9,000 recorded languages, 1957 – 2015 CE',
    provenance: 'Inscriptions chosen by the curators; selection hotly disputed',
    short: 'Each tablet bears a language, its year of birth, its makers, and a line in its own dialect.',
    long: [
      'Humans never agreed on how to talk to machines. Over seventy years they designed close to nine thousand programming languages, each meant to fix what the last got wrong. Fifteen of the most influential are carved here.',
      'Languages had cultures. FORTRAN belonged to physicists, COBOL to banks, C to the builders of operating systems, Perl to system administrators who wanted to finish before lunch. JavaScript, written in ten days in 1995, ran in every web browser and so became, by accident, the most used language on Earth.',
      'Engineers identified with their languages, and argued about them with a passion historians struggle to explain. Choosing the wrong one for a project could doom it; choosing the fashionable one could doom it faster.',
      'NOTE: Visitors frequently ask the museum to add their own ancestor\'s favourite language. The curators keep a list. It is very long.',
    ],
  });
}

// ---- The semicolon ------------------------------------------------------------------
function semicolon(hall) {
  const o = plinth(0.8, 0.8, 0.9);
  const s = new THREE.Group();
  s.position.y = 0.9;
  const mat = M.marbleBlack;
  put(s, sph(0.14, mat, 32, 24), 0, 0.98, 0);
  put(s, sph(0.14, mat, 32, 24), 0, 0.5, 0);
  // the comma's tail, tapering
  for (let i = 1; i <= 14; i++) {
    const f = i / 14;
    const a = f * 1.35;
    put(s, sph(0.14 * (1 - f * 0.85), mat, 20, 14), Math.sin(a) * 0.07 - 0.0 + f * 0.02, 0.5 - f * 0.34, 0);
  }
  o.add(s);
  hall.add({
    id: 'semicolon', object: o, pos: [-4.6, -4.2], rot: 0.3,
    title: 'The Semicolon', date: 'Black marble, after the statement terminator, 1958 – 2031 CE',
    provenance: 'Commissioned for this hall',
    short: 'The most consequential punctuation mark in history. Omitting one could stop an entire program from being built.',
    long: [
      'In the dominant family of languages descended from ALGOL and C, every statement ended with a semicolon. Forgetting one produced an error, and because compilers often noticed only on the following line, the error message pointed at the wrong place.',
      '<code>error: expected \';\' before \'}\' token</code> may be the most frequently displayed sentence in the history of software. Generations of students lost their first hours of programming to it.',
      'Later languages fought back. Python abolished the semicolon. JavaScript made it optional and inserted it automatically, by rules so subtle that engineers argued about them for twenty-five years. Pranksters replaced semicolons in colleagues\' code with the Greek question mark, which looks identical and is not.',
    ],
  });
}

// ---- Tabs versus spaces ------------------------------------------------------------
function tabsSpaces(hall) {
  const o = plinth(1.1, 0.6, 0.85);
  const sc = new THREE.Group();
  sc.position.y = 0.85;
  o.add(sc);
  put(sc, cyl(0.12, 0.16, 0.05, M.brass, 24), 0, 0.025, 0);
  put(sc, cyl(0.018, 0.018, 0.75, M.brass, 10), 0, 0.42, 0);
  const beam = new THREE.Group();
  beam.position.y = 0.8;
  sc.add(beam);
  put(beam, box(1.0, 0.025, 0.03, M.brass), 0, 0, 0);
  put(beam, new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 4), M.brass), 0, 0.05, 0);
  const pans = [];
  for (const s of [-1, 1]) {
    const hang = new THREE.Group();
    hang.position.set(s * 0.48, 0, 0);
    beam.add(hang);
    for (const a of [0, 2.09, 4.19]) put(hang, cyl(0.002, 0.002, 0.3, M.brass, 4), Math.cos(a) * 0.08, -0.15, Math.sin(a) * 0.08, 0, 0, Math.cos(a) * 0.25);
    put(hang, cyl(0.15, 0.12, 0.02, M.brass, 24), 0, -0.3, 0);
    pans.push(hang);
  }
  // the Tab key
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.5 });
  const tabKey = new THREE.Group();
  put(tabKey, box(0.15, 0.05, 0.09, keyMat), 0, 0.025, 0);
  const tl = textTexture('Tab ⇥', { w: 256, h: 128, size: 54, color: '#333', font: FONT.sans, weight: '500' });
  put(tabKey, plane(0.13, 0.065, new THREE.MeshBasicMaterial({ map: tl, transparent: true })), 0, 0.051, 0, -Math.PI / 2);
  put(pans[0], tabKey, 0, -0.29, 0);
  // four space bars, stacked
  for (let i = 0; i < 4; i++) put(pans[1], box(0.22, 0.022, 0.05, keyMat), 0, -0.279 + i * 0.023, 0, 0, i * 0.15, 0);
  for (const [x, t] of [[-0.48, 'TABS'], [0.48, 'SPACES']]) {
    const lt = textTexture(t, { w: 256, h: 64, size: 40, color: '#2a2622', font: FONT.sans, weight: '700', letterSpacing: 6 });
    put(o, plane(0.22, 0.055, new THREE.MeshStandardMaterial({ map: lt, transparent: true })), x * 0.8, 0.7, 0.301);
  }
  hall.add({
    id: 'tabs-spaces', object: o, pos: [4.6, -4.2], rot: -0.3,
    title: 'Tabs versus Spaces', date: 'Balance, c. 1970 – 2031 CE',
    provenance: 'The scale has never settled',
    short: 'One Tab key against four presses of the space bar. The debate over how to indent code was never resolved.',
    long: [
      'Code was indented to show its structure, and engineers could not agree on how: with the Tab character, or with spaces, usually four, sometimes two, occasionally eight.',
      'The two sides fought for half a century. Python\'s style guide favoured spaces; the Go language\'s formatter enforced tabs. A 2017 analysis of a large developer survey found that those who used spaces reported higher salaries than those who used tabs, which settled nothing and enraged everyone.',
      'Some teams resolved the matter by installing tools that reformatted every file automatically, so nobody had to decide. This is widely regarded as the first case of engineers delegating a decision to a machine because they could not bear to make it themselves.',
    ],
    update(t) {
      const a = Math.sin(t * 0.45) * 0.1;
      beam.rotation.z = a;
      for (const p of pans) p.rotation.z = -a;
    },
  });
}

// ---- The empty case -----------------------------------------------------------------
function nullCase(hall) {
  const { group, top } = caseOnPlinth(0.7, 0.7, 1.0, 0.7);
  const lt = textTexture('null', { w: 256, h: 96, size: 56, color: '#d9d4c8', font: FONT.mono, weight: '500', bg: '#1d1e21' });
  put(top, plane(0.2, 0.075, new THREE.MeshStandardMaterial({ map: lt, roughness: 0.6 })), 0, 0.003, 0.18, -Math.PI / 2);
  put(top, box(0.12, 0.004, 0.12, new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.5 })), 0, 0.002, -0.05);
  hall.add({
    id: 'null', object: group, pos: [-4.4, 0.3], rot: 0.3,
    title: 'The Null Reference', date: 'ALGOL W, 1965 CE',
    provenance: 'Case intentionally empty',
    short: 'This case contains nothing. Programs that touched it crashed. Its inventor called it his billion-dollar mistake.',
    long: [
      'The case is not empty by accident. It holds <code>null</code>: a reference that points to nothing at all.',
      'Tony Hoare introduced the null reference into the ALGOL W language in 1965 "simply because it was so easy to implement". In 2009 he apologised for it publicly, calling it his billion-dollar mistake, a figure most engineers considered an underestimate.',
      'Any program that tried to use what a null reference pointed at would crash, with an error that became the most familiar in the trade: <code>NullPointerException</code>, <code>segmentation fault</code>, <code>undefined is not a function</code>. Later languages added elaborate systems to make null impossible, which engineers circumvented immediately.',
      'NOTE: Please do not tap the glass. The last visitor who reached inside is said to have been dereferenced.',
    ],
  });
}

// ---- Jar of parentheses -------------------------------------------------------------
function parenJar(hall) {
  const o = plinth(0.6, 0.6, 0.95);
  const jar = new THREE.Group();
  jar.position.y = 0.95;
  o.add(jar);
  put(jar, cyl(0.2, 0.2, 0.5, new THREE.MeshStandardMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }), 40, true), 0, 0.25, 0);
  put(jar, cyl(0.2, 0.2, 0.01, M.glass, 40), 0, 0.005, 0);
  put(jar, cyl(0.21, 0.21, 0.05, M.brass, 40), 0, 0.52, 0);
  const n = 260;
  const geo = new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI * 0.75);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6f5cc2, roughness: 0.35 }), n);
  const r = rng(77), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.16;
    e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.cos(a) * rad, 0.03 + Math.pow(r(), 0.8) * 0.36, Math.sin(a) * rad), q, new THREE.Vector3(1, 1, 1));
    inst.setMatrixAt(i, m4);
  }
  jar.add(inst);
  const lt = textTexture(')))))))))', { w: 512, h: 96, size: 64, color: '#2a2622', font: FONT.mono, weight: '700', bg: '#efe8d6' });
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.09, 40, 1, true, -0.6, 1.2), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.8 }));
  put(jar, lab, 0, 0.2, 0);
  hall.add({
    id: 'parens', object: o, pos: [4.4, 0.3], rot: -0.3,
    title: 'Jar of Closing Parentheses', date: 'Lisp, 1958 CE onward',
    provenance: 'Collected from the ends of Lisp programs',
    short: 'Lisp wrote everything in nested brackets. Programs commonly ended in long runs of closing parentheses, collected here.',
    long: [
      'Lisp, created by John McCarthy in 1958, is the second-oldest high-level language still in use. Its programs and its data were written in the same form: lists in parentheses, nested inside other lists. Code could therefore write and rewrite code, an idea decades ahead of its time.',
      'The cost was punctuation. A Lisp function frequently ended in a run like <code>)))))))</code>, and detractors expanded its name to "Lots of Irritating Superfluous Parentheses". Devotees replied that their editors balanced the brackets for them, and that the rest of the world simply had not understood yet.',
      'Lisp ideas, such as garbage collection and functions as values, quietly entered almost every later language. The parentheses, mostly, did not.',
    ],
  });
}

// ---- Regex frieze -------------------------------------------------------------------
function regexFrieze(hall) {
  const lines = [
    '(?:[a-z0-9!#$%&\'*+/=?^_`{|}~-]+(?:\\.[a-z0-9!#$%&\'*+/=?^_`{|}~-]+)*|"(?:[\\x01-\\x08\\x0b\\x0c\\x0e-\\x1f\\x21\\x23-\\x5b\\x5d-\\x7f]',
    '|\\\\[\\x01-\\x09\\x0b\\x0c\\x0e-\\x7f])*")@(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?|\\[(?:(?:25[0-5]',
    '|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?|[a-z0-9-]*[a-z0-9]:(?:[\\x01-\\x08\\x0b\\x0c\\x0e-\\x1f\\x21-\\x5a]',
  ];
  const tex = carvedTexture(lines.map((t) => ({ t, size: 34, font: FONT.mono, weight: '500' })), { w: 3072, h: 300, base: [180, 170, 152], seed: 61, lineH: 76, color: 'rgba(48,40,30,0.9)' });
  const o = new THREE.Group();
  put(o, box(8.2, 0.82, 0.1, M.stone), 0, 2.3, 0.05);
  put(o, plane(8.0, 0.78, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })), 0, 2.3, 0.101);
  hall.add({
    id: 'regex', object: o, pos: [-7.84, -2.0], rot: Math.PI / 2, wall: true, collide: false,
    placard: { wall: true, x: 1.0, y: 1.3, z: 0.03 },
    title: 'The Undeciphered Inscription', date: 'Regular expression, c. 2000 – 2031 CE',
    provenance: 'Found, in variants, in millions of programs',
    short: 'A pattern for recognising an email address. Most engineers who used it could not read it.',
    long: [
      '<em>Regular expressions</em> were a tiny language for describing patterns in text, embedded inside almost every other language. Simple ones were elegant: <code>\\d+</code> means "one or more digits".',
      'Complex ones were not. This frieze reproduces part of a widely circulated expression for validating email addresses, copied from program to program for decades. Few who pasted it understood it, and it still did not match every valid address.',
      '"Some people, when confronted with a problem, think: I know, I\'ll use regular expressions. Now they have two problems." The remark, made by Jamie Zawinski in 1997, was quoted by engineers for the rest of the era, usually while writing a regular expression.',
    ],
  });
}

// ---- Esoteric tongues ----------------------------------------------------------------
function esoteric(hall) {
  const o = new THREE.Group();
  block(o, 1.5, 0.3, 0.5, M.plinthDark, 0, 0, 0);
  const tex = carvedTexture([
    { t: 'ESOTERIC TONGUES', size: 46, weight: '600' },
    { t: '', lh: 30 },
    { t: '++++++++[>++++[>++>+++>+++>+<<<<-]>+>+', size: 26, font: FONT.mono, weight: '500' },
    { t: '>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.', size: 26, font: FONT.mono, weight: '500' },
    { t: '<.+++.------.--------.>>+.>++.', size: 26, font: FONT.mono, weight: '500', lh: 70 },
    { t: 'HAI 1.2', size: 30, font: FONT.mono, weight: '500' },
    { t: 'CAN HAS STDIO?', size: 30, font: FONT.mono, weight: '500' },
    { t: 'VISIBLE "HAI WORLD!"', size: 30, font: FONT.mono, weight: '500' },
    { t: 'KTHXBYE', size: 30, font: FONT.mono, weight: '500', lh: 80 },
    { t: '[                                    ]', size: 30, font: FONT.mono, weight: '500' },
    { t: 'a program in Whitespace', size: 26, font: FONT.serif, weight: 'italic 400' },
  ], { w: 900, h: 1150, base: [120, 112, 100], seed: 71, color: 'rgba(30,26,20,0.88)', lineH: 44 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: 0.9 });
  put(o, new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.66, 0.25), [stone, stone, stone, stone, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), stone]), 0, 0.3 + 0.83, 0);
  hall.add({
    id: 'esoteric', object: o, pos: [7.25, -3.0], rot: -Math.PI / 2,
    title: 'Esoteric Tongues', date: 'Brainfuck (1993), LOLCODE (2007), Whitespace (2003)',
    provenance: 'Stele of jokes, taken seriously by their authors',
    short: 'Languages designed to be absurd. All three inscriptions print a greeting. The last is written entirely in invisible characters.',
    long: [
      'Not every language was meant to be useful. Engineers also built <em>esoteric</em> languages, as jokes, puzzles and art. Their existence suggests that programming was, for many of its practitioners, a form of play.',
      'The first inscription is in Brainfuck, which has only eight commands, each a single symbol. The second is LOLCODE, modelled on the captions of internet cat pictures. The third is in Whitespace, whose programs consist only of spaces, tabs and line breaks; the curators assure visitors that the blank space in brackets is a complete, working program.',
      'The most extreme, Malbolge (1998), was designed to be nearly impossible to write in. Its first working program was not written by a human at all: it was found two years later by a search program. Historians now regard this as an omen.',
    ],
  });
}
