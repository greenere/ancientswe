import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/player/input.js';

// Drive the same pointer listeners as the museum with a 120px pad centred
// on (80, 640). No WebGL context or browser dependency is needed in CI.
function controls(t) {
  const canvas = new EventTarget();
  canvas.setPointerCapture = () => {};
  const classes = new Set();
  const pad = {
    getBoundingClientRect: () => ({ left: 20, top: 580, width: 120, height: 120 }),
    classList: {
      add: name => classes.add(name),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
    },
  };
  const elements = { stick: pad, 'stick-knob': { style: {} }, 'walk-hint': {} };
  globalThis.document = Object.assign(new EventTarget(), { getElementById: id => elements[id] });
  globalThis.window = new EventTarget();
  globalThis.innerWidth = 390;
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.innerWidth;
  });
  const looks = [];
  const input = new Input(canvas, { look: (x, y) => looks.push([x, y]) });
  input.enabled = true;
  function send(type, id, x, y) {
    canvas.dispatchEvent(Object.assign(new Event(type), {
      pointerType: 'touch', pointerId: id, clientX: x, clientY: y,
    }));
  }
  return { input, send, looks, classes };
}

test('pressing each letter walks immediately and releasing stops', t => {
  const { input, send } = controls(t);
  for (const [left, top, x, z] of [[83,598,0,1], [38,640,-1,0], [80,682,0,-1], [122,640,1,0]]) {
    send('pointerdown', 1, left, top);
    assert.deepEqual(input.axes(), { x, z, run: false });
    send('pointerup', 1, left, top);
    assert.deepEqual(input.axes(), { x: 0, z: 0, run: false });
  }
});

test('dragging beyond the pad runs and pulling back walks without toggling at the rim', t => {
  const { input, send, classes } = controls(t);
  send('pointerdown', 1, 80, 598);
  for (const [distance, run] of [[64, false], [72, true], [64, true], [55, false], [80, true]]) {
    send('pointermove', 1, 80, 640 - distance);
    assert.deepEqual(input.axes(), { x: 0, z: 1, run });
    assert.equal(classes.has('running'), run);
  }
  send('pointerup', 1, 80, 560);
  assert.deepEqual(input.axes(), { x: 0, z: 0, run: false });
  assert.equal(classes.has('running'), false);
});

test('a free drag runs diagonally while looking and cancels independently of Shift', t => {
  const { input, send, looks, classes } = controls(t);
  send('pointerdown', 1, 120, 300);
  send('pointermove', 1, 175, 245);
  send('pointerdown', 2, 280, 380);
  send('pointermove', 2, 300, 400);
  assert.deepEqual(looks, [[.1, .1]]);
  const { x, z, run } = input.axes();
  assert.ok(run && x > .7 && z > .7 && Math.hypot(x, z) <= 1);
  send('pointercancel', 1, 175, 245);
  assert.equal(classes.has('running'), false);
  assert.equal(input.axes().run, false);
  input.keys.add('ShiftLeft');
  assert.equal(input.axes().run, true);
});

test('the two thumbs move independently and cancelled gestures never inspect', t => {
  const { input, send, looks } = controls(t);
  let taps = 0;
  input.handlers.tap = () => taps++;
  send('pointerdown', 1, 120, 300);
  assert.equal(input.axes().z, 0);
  send('pointermove', 1, 160, 260);
  send('pointerdown', 2, 280, 380);
  send('pointermove', 2, 300, 400);
  assert.deepEqual(looks, [[.1, .1]]);
  send('pointercancel', 2, 300, 400);
  const { x, z } = input.axes();
  assert.ok(x > .7 && z > .7 && Math.hypot(x, z) <= 1);
  send('lostpointercapture', 1, 160, 260);
  assert.equal(input.axes().z, 0);
  send('pointerdown', 3, 250, 300);
  send('pointercancel', 3, 250, 300);
  assert.equal(taps, 0);
  send('pointerdown', 4, 250, 300);
  send('pointerup', 4, 250, 300);
  assert.equal(taps, 1);
});

test('opening an overlay, rotating or leaving the page stops a held direction', t => {
  const { input, send } = controls(t);
  for (const event of ['resize', 'blur', 'suspend']) {
    send('pointerdown', 1, 80, 598);
    send('pointermove', 1, 80, 560);
    assert.equal(input.axes().run, true);
    if (event === 'suspend') input.suspend();
    else window.dispatchEvent(new Event(event));
    send('pointermove', 1, 80, 520);
    assert.deepEqual(input.axes(), { x: 0, z: 0, run: false });
    assert.equal(input.touch.stick, null);
  }
  send('pointerdown', 2, 80, 598);
  assert.equal(input.axes().z, 0);
});
