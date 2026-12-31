import test from 'node:test';
import assert from 'node:assert/strict';
import { graphicsProfile, density, WalkingResolution } from '../src/world/quality.js';

test('a slow Atrium cannot permanently soften a visit to a faster gallery', () => {
  const walk = new WalkingResolution();
  function simulate(fps, seconds) {
    for (let i = 0; i < fps * seconds; i++) walk.sample(1 / fps);
  }
  simulate(35, 6.3);
  assert.equal(walk.scale, .6);
  simulate(60, 3.4);
  assert.equal(walk.scale, .6);
  simulate(60, 30);
  assert.equal(walk.scale, 1);
  assert.equal(walk.sample(2), false);
});

test('mobile render buffers stay bounded on high-density screens in either orientation', () => {
  const mobile = graphicsProfile(true);
  for (const [width, height] of [[440, 956], [956, 440], [1024, 1366], [1366, 1024]]) {
    const ratio = density(mobile, width, height, 3);
    assert.ok(width * height * ratio ** 2 <= 950001);
    assert.ok(ratio <= 1.5);
  }
  assert.equal(density(graphicsProfile(false), 1440, 900, 2), 2);
});

test('the recovery profile reduces both the scene and inspection buffers', () => {
  const mobile = graphicsProfile(true);
  assert.deepEqual(graphicsProfile(false, 'mobile'), mobile);
  assert.equal(graphicsProfile(false).textureScale, 1);
  for (const touch of [false, true]) {
    const low = graphicsProfile(touch, 'low');
    assert.ok(low.textureScale < mobile.textureScale);
    assert.ok(low.detailPixels < mobile.detailPixels);
    assert.ok(low.pixelBudget < mobile.pixelBudget);
  }
});
