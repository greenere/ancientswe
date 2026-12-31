import * as THREE from 'three';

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
  const samples = [[.5, 2.5, .42], [1.1, 2.5, .42], [.5, 1.9, .2], [.75, 4.2, .8]];
  let worst = 0;
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    sky.orbitLens.value = true;
    for (const [zoom, yaw, elevation] of samples) {
      camera.rotation.set(-elevation, yaw, 0, 'YXZ');
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
      const dir = planet.position.clone().normalize().applyQuaternion(camera.quaternion.clone().invert());
      const k = h * camera.projectionMatrix.elements[5] / (cos - dir.z);
      const cx = w/2 + k*dir.x, cy = h/2 + k*dir.y, radius = k*sin;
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
