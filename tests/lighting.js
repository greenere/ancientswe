// Sweep a thin lamp across a pair of pixels, including the boundary between two
// half-resolution bloom texels. Use the live GPU without moving the visitor.
import * as THREE from 'three';
import { createBloom } from '../src/world/finish.js';
import { strip } from '../src/world/strips.js';
import { glow } from '../src/world/materials.js';

export function checkLighting({ renderer } = window.__museum) {
  const saved = renderer.getRenderTarget();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  const camera = new THREE.PerspectiveCamera(90, 1, .01, 10);
  camera.position.z = 1;
  const source = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
  const bloom = createBloom(64, 64);
  const lamp = strip(1, .025, glow(0xffffff, 2.6)); // 0.8 pixels wide at this distance
  scene.add(lamp);

  const pixels = new Uint16Array(64 * 4);
  function energy(target) {
    renderer.readRenderTargetPixels(target, target.width / 2, 0, 1, target.height, pixels);
    let sum = 0;
    for (let i = 0; i < target.height; ++i) sum += THREE.DataUtils.fromHalfFloat(pixels[i * 4]);
    return sum;
  }

  try {
    const direct = [], halo = [];
    for (let i = 0; i <= 16; ++i) {
      lamp.position.y = (i / 8 - 1) / 32;
      renderer.setRenderTarget(source);
      renderer.render(scene, camera);
      direct.push(energy(source));
      bloom.render(renderer, null, source);
      halo.push(energy(bloom.renderTargetBright));
    }
    // A missing line, a vanished halo or a large brightness swing all fail.
    const variation = series => 1 - Math.min(...series) / Math.max(...series);
    const result = { lamp: variation(direct), halo: variation(halo) };
    if (!(result.lamp < .08 && result.halo < .15)) {
      throw new Error('Unstable strip lighting ' + JSON.stringify(result));
    }
    return result;
  } finally {
    renderer.setRenderTarget(saved);
    lamp.geometry.dispose();
    bloom.dispose();
    source.dispose();
  }
}
