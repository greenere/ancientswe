// First-person body: a floor-level rig (position + yaw) carrying the camera
// (pitch). Desktop, touch and VR all drive the same rig, so collision and
// hall detection work identically everywhere.
import * as THREE from 'three';
import { pushCircle } from '../world/geom.js';

export const EYE_HEIGHT = 1.65;

export class Player {
  constructor(camera, museum) {
    this.museum = museum;
    this.camera = camera;
    this.rig = new THREE.Group();
    this.rig.add(camera);
    camera.position.set(0, EYE_HEIGHT, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.radius = 0.3;
    this.vel = new THREE.Vector2();
    this.bobPhase = 0;
    this.stepAcc = 0;
    this.onStep = null;
    this.xr = false;
  }

  place(x, z, yaw = 0) {
    this.rig.position.set(x, 0, z);
    this.yaw = yaw; this.pitch = 0;
    this.applyLook();
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.45, 1.45);
    this.applyLook();
  }

  applyLook() {
    this.rig.rotation.y = this.yaw;
    if (!this.xr) this.camera.rotation.set(this.pitch, 0, 0, 'YXZ');
  }

  // input: {x: strafe -1..1, z: forward -1..1}; heading: yaw to move relative to.
  update(dt, input, run = false, heading = this.yaw) {
    const speed = run ? 4.2 : 2.2;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    // forward is -Z at yaw 0
    const tx = (input.x * cos - input.z * sin) * speed;
    const tz = (-input.x * sin - input.z * cos) * speed;
    const k = 1 - Math.exp(-dt * 10);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.y += (tz - this.vel.y) * k;
    const moving = this.vel.lengthSq() > 0.02;
    if (moving) this.move(this.vel.x * dt, this.vel.y * dt);

    // gentle head bob + footsteps (desktop only; XR heads bob on their own)
    const v = this.vel.length();
    if (!this.xr) {
      this.bobPhase += dt * v * 2.6;
      this.camera.position.y = EYE_HEIGHT + Math.sin(this.bobPhase * 2) * 0.018 * Math.min(1, v / 2);
    }
    this.stepAcc += v * dt;
    const stride = run ? 0.95 : 0.75;
    if (this.stepAcc > stride) { this.stepAcc = 0; this.onStep?.(v); }
  }

  move(dx, dz) {
    const p = this.rig.position;
    let x = p.x + dx, z = p.z + dz;
    const r = this.radius;
    // colliders are oriented boxes (the station's walls run at 11 angles)
    for (let it = 0; it < 3; it++) {
      for (const c of this.museum.colliders) {
        const out = pushCircle(c, x, z, r);
        if (out) { x = out[0]; z = out[1]; }
      }
    }
    p.x = x; p.z = z;
  }

  // World-space eye position and look direction.
  eye(out = new THREE.Vector3()) { return this.camera.getWorldPosition(out); }
  dir(out = new THREE.Vector3()) { return this.camera.getWorldDirection(out); }
}
