import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/player/input.js';

// Drive the same pointer listeners as the museum with a 120px pad centred
// on (80, 640). No WebGL context or browser dependency is needed in CI.
function controls(t) {
  const canvas = new EventTarget();
  canvas.setPointerCapture = () => {};
  const pad = {
    getBoundingClientRect: () => ({ left: 20, top: 580, width: 120, height: 120 }),
    classList: { add() {}, remove() {} },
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
  return { input, send, looks };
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
    assert.equal(input.axes().z, 1);
    if (event === 'suspend') input.suspend();
    else window.dispatchEvent(new Event(event));
    send('pointermove', 1, 80, 520);
    assert.equal(input.axes().z, 0);
    assert.equal(input.touch.stick, null);
  }
  send('pointerdown', 2, 80, 598);
  assert.equal(input.axes().z, 0);
});
