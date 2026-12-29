// The archive: an orbital station laid out like a processor. Ten halls (the cores)
// plug into an eleven-sided ring corridor (the ring bus); the Arrival Atrium takes
// the eleventh facet; the Core floats inside the ring, reached by a bridge.
// Also the bookkeeping for halls, exhibits, colliders and inspection targets.
import * as THREE from 'three';
import { M, TEX, glow, neon } from './materials.js';
import { put, box, plane, lightPool, lightBeam, contactShadow, block, cyl, rbox } from './props.js';
import { canvasTexture, holoPlacardTexture, FONT, drawWrapped, curtainTexture } from './textures.js';
import { mergeStatic } from './merge.js';
import { obb, obbFromRect, inPoly, SIDES, STEP, phi, normal, ngon, halfSide } from './geom.js';

export const PLAN = {
  room: { hw: 8, front: 4, back: -9, h: 6 }, // hall-local frame; the door is in the front wall
  ringIn: 21.25, ringOut: 27.25, ringH: 6.2, glassStrip: 0.9,
  core: 9, coreH: 9.5, coreGlass: [2.4, 5.2],
  bridgeFacet: 10, bridge: { w: 4, h: 3.6 },
  door: { w: 4.4, h: 3.6 },
  gate: { w: 7, h: 5 },
  atrium: { cz: 38, h: 8 },
};
// The atrium's floor plan in its own frame (front facet at z = -10.75).
PLAN.atrium.poly = [[-7.73, -10.58], [-13.94, -0.91], [-13.94, 5], [-8, 11], [8, 11], [13.94, 5], [13.94, -0.91], [7.73, -10.58]];

const WALL_T = 0.3;
const pt = (v) => [v.x, v.z];

export class Museum {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.colliders = []; // oriented boxes (geom.obb)
    this.occluders = []; // oriented boxes with height: walls that block inspection rays
    this.exhibits = [];
    this.halls = [];
    this.updaters = [];
    this.spawn = { x: 0, z: 0, yaw: 0 };
  }

  addCollider(minX, minZ, maxX, maxZ) { this.colliders.push(obbFromRect(minX, minZ, maxX, maxZ)); }
  addOBB(b) { this.colliders.push(b); }

  // A box with UVs scaled so tiling textures keep a constant world size.
  slab(len, h, d, mat, x, y, z, yaw = 0, tile = 4) {
    const geo = new THREE.BoxGeometry(len, h, d);
    const uv = geo.attributes.uv;
    const dims = [[d, h], [d, h], [len, d], [len, d], [len, h], [len, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.root.add(m);
    return m;
  }

  // A wall from point a to point b ([x, z]). Its +z face ("pos") looks along
  // (-dz, dx), i.e. to the left of a->b. `mat` is one material or {pos, neg}.
  // Openings are measured along the wall from a: {c, w, y0 = 0, h, glass, mullion}.
  // `base`/`cove` are {pos, neg} glow materials for strips at the floor / ceiling line.
  wall(a, b, h, openings = [], mat = M.hull, { y0 = 0, collide = true, base = null, cove = null, tile = 4 } = {}) {
    const [ax, az] = a, [bx, bz] = b;
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const yaw = Math.atan2(-(bz - az), bx - ax);
    const nx = -uz, nz = ux;
    const faces = mat.pos ? [mat.pos, mat.pos, mat.pos, mat.pos, mat.pos, mat.neg] : mat;
    const at = (s) => [ax + ux * s, az + uz * s];
    const pieces = [];
    let cur = 0;
    for (const o of [...openings].sort((p, q) => p.c - q.c)) {
      const s = o.c - o.w / 2, e = o.c + o.w / 2, oy0 = o.y0 ?? 0;
      if (s > cur) pieces.push({ s: cur, e: s, ya: y0, yb: h, solid: true });
      if (oy0 > y0) pieces.push({ s, e, ya: y0, yb: oy0, solid: true, sill: true });
      if (o.h < h) pieces.push({ s, e, ya: o.h, yb: h, solid: false });
      if (o.glass) {
        const [gx, gz] = at(o.c), gh = o.h - oy0;
        put(this.root, plane(o.w, gh, M.window), gx, oy0 + gh / 2, gz, 0, yaw, 0);
        const bars = o.mullion ? Math.max(1, Math.round(o.w / o.mullion)) : 1;
        for (let i = 1; i < bars; i++) {
          const [mx, mz] = at(s + (o.w * i) / bars);
          put(this.root, box(0.07, gh, 0.14, M.frame), mx, oy0 + gh / 2, mz, 0, yaw, 0);
        }
        if (collide) this.colliders.push(obb(gx, gz, o.w / 2, WALL_T / 2, yaw));
      }
      cur = e;
    }
    if (cur < len) pieces.push({ s: cur, e: len, ya: y0, yb: h, solid: true });

    for (const p of pieces) {
      const l = p.e - p.s, [cx, cz] = at((p.s + p.e) / 2), hh = p.yb - p.ya;
      if (l < 0.01 || hh < 0.01) continue;
      this.slab(l, hh, WALL_T, faces, cx, p.ya + hh / 2, cz, yaw, tile);
      this.occluders.push(obb(cx, cz, l / 2, WALL_T / 2, yaw, p.ya, p.yb));
      // only pieces that stand above the deck block the way (not the skirt under a doorway)
      if (p.solid && collide && p.ya <= 0.5 && p.yb > 0.3) this.colliders.push(obb(cx, cz, l / 2, WALL_T / 2, yaw));
      // light lines along the floor and under the ceiling
      for (const [spec, y, need] of [[base, 0.09, p.ya <= 0 && (p.solid || p.sill)], [cove, h - 0.28, p.yb >= h - 0.01]]) {
        if (!spec || !need) continue;
        for (const [m, sgn] of [[spec.pos, 1], [spec.neg, -1]]) {
          if (!m) continue;
          const off = WALL_T / 2 + 0.012;
          put(this.root, box(l, 0.035, 0.024, m), cx + nx * off * sgn, y, cz + nz * off * sgn, 0, yaw, 0);
        }
      }
    }
    return { len, yaw, ux, uz, nx, nz, at };
  }

  // A glowing portal frame around an opening in a wall returned by wall().
  portal(w, c, ow, oh, glowPos, glowNeg = glowPos) {
    const [cx, cz] = w.at(c);
    const d = WALL_T + 0.22, t = 0.22;
    for (const s of [-1, 1]) {
      const [jx, jz] = w.at(c + s * (ow / 2 + t / 2));
      put(this.root, box(t, oh + t, d, M.frame), jx, (oh + t) / 2, jz, 0, w.yaw, 0);
    }
    put(this.root, box(ow + t * 2, t, d, M.frame), cx, oh + t / 2, cz, 0, w.yaw, 0);
    for (const [m, sgn] of [[glowPos, 1], [glowNeg, -1]]) {
      if (!m) continue;
      const off = d / 2 + 0.005;
      for (const s of [-1, 1]) {
        const [jx, jz] = w.at(c + s * (ow / 2 + 0.03));
        put(this.root, box(0.03, oh, 0.01, m), jx + w.nx * off * sgn, oh / 2, jz + w.nz * off * sgn, 0, w.yaw, 0);
      }
      put(this.root, box(ow + 0.06, 0.03, 0.01, m), cx + w.nx * off * sgn, oh + 0.03, cz + w.nz * off * sgn, 0, w.yaw, 0);
    }
  }

  // Flat polygons for floors (facing up) and ceilings (facing down); holes allowed.
  poly(points, mat, y, up = true, holes = [], tile = 4) {
    const sh = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, up ? -z : z)));
    for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, up ? -z : z))));
    const geo = new THREE.ShapeGeometry(sh, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    m.position.y = y;
    this.root.add(m);
    return m;
  }

  hall(def) {
    const h = new Hall(this, def);
    this.halls.push(h);
    return h;
  }

  // Called once all exhibits are placed: inspection targets and colliders as oriented boxes.
  finalize() {
    this.root.updateMatrixWorld(true);
    const c = new THREE.Vector3(), sz = new THREE.Vector3();
    for (const ex of this.exhibits) {
      const mw = ex.object.matrixWorld.elements;
      const yaw = Math.atan2(mw[8], mw[0]);
      const lb = ex.localBox;
      lb.getCenter(c).applyMatrix4(ex.object.matrixWorld);
      lb.getSize(sz);
      ex.center = c.clone();
      ex.hit = obb(c.x, c.z, sz.x / 2 + 0.12, sz.z / 2 + 0.12, yaw, c.y - sz.y / 2 - 0.12, c.y + sz.y / 2 + 0.12);
      if (ex.placardMesh) {
        const pb = new THREE.Box3().setFromObject(ex.placardMesh).expandByScalar(0.08);
        ex.hitPlacard = obbFromRect(pb.min.x, pb.min.z, pb.max.x, pb.max.z, pb.min.y, pb.max.y);
      }
      if (ex.collide === false) continue;
      if (Array.isArray(ex.collide)) {
        const [w, d] = ex.collide;
        const p = new THREE.Vector3().setFromMatrixPosition(ex.object.matrixWorld);
        this.addOBB(obb(p.x, p.z, w / 2, d / 2, yaw));
      } else if (c.y - sz.y / 2 < 1.2) {
        this.addOBB(obb(c.x, c.z, sz.x / 2 + 0.05, sz.z / 2 + 0.05, yaw));
      }
    }
    this.batch();
  }

  // Fold static geometry into per-material batches: the building itself, then each hall
  // (so hall culling still works). Exhibits that animate or have widgets keep their own
  // meshes unless they declare `merge: true` (their motion lives in instanced meshes or
  // textures only); `keep` lists extra objects that must stay separate.
  batch() {
    const skip = new Set();
    for (const ex of this.exhibits) {
      if ((ex.update || ex.widget) && ex.merge !== true) skip.add(ex.model);
      for (const o of ex.keep || []) skip.add(o);
    }
    for (const o of this.keep || []) skip.add(o);
    const before = this.meshCount();
    const hallGroups = new Set(this.halls.map((h) => h.group));
    mergeStatic(this.root, (o) => hallGroups.has(o) || skip.has(o));
    for (const h of this.halls) mergeStatic(h.group, (o) => skip.has(o));
    this.stats = { meshesBefore: before, meshesAfter: this.meshCount() };
  }

  meshCount() {
    let n = 0;
    this.root.traverse((o) => { if (o.isMesh) n++; });
    return n;
  }

  hallAt(x, z) {
    for (const h of this.halls) if (!h.custom && h.contains(x, z)) return h;
    for (const h of this.halls) if (h.custom && h.contains(x, z)) return h;
    return null;
  }
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export class Hall {
  constructor(museum, def) {
    Object.assign(this, def);
    this.museum = museum;
    this.roman = ROMAN[def.num] || '';
    this.group = new THREE.Group();
    museum.root.add(this.group);
    this.count = 0;
    this.polys = [];
    if (def.custom) {
      this.group.position.set(def.cx || 0, 0, def.cz || 0);
      this.group.rotation.y = def.rotY || 0;
      this.group.updateMatrixWorld(true);
    } else {
      // rooms plug into facet `slot` of the ring, door (local +z) facing the centre
      const [nx, nz] = normal(def.slot), d = PLAN.ringOut + PLAN.room.front;
      this.group.position.set(nx * d, 0, nz * d);
      this.group.rotation.y = phi(def.slot) + Math.PI;
      this.group.updateMatrixWorld(true);
      const R = PLAN.room;
      this.polys.push([[-R.hw, R.front], [R.hw, R.front], [R.hw, R.back], [-R.hw, R.back]].map(([x, z]) => pt(this.toWorld(x, z))));
      this.doorBox = new THREE.Box3().setFromCenterAndSize(this.toWorld(0, R.front, PLAN.door.h / 2), new THREE.Vector3(PLAN.door.w, PLAN.door.h, PLAN.door.w));
      this.decorateRoom();
    }
  }

  contains(x, z) {
    if (this.hole && inPoly(this.hole, x, z)) return false;
    return this.polys.some((p) => inPoly(p, x, z));
  }

  decorateRoom() {
    const g = this.group, R = PLAN.room;
    const accent = this.accent || '#7fe3ff';
    const glowA = neon(accent, 1.45);
    // Hall title as light on the back wall.
    const title = canvasTexture(2048, 400, (c, w) => {
      c.textAlign = 'center';
      c.fillStyle = accent;
      c.font = `500 60px ${FONT.display}`;
      c.letterSpacing = '22px';
      c.fillText(`HALL ${this.roman}`, w / 2, 88);
      c.letterSpacing = '4px';
      c.fillStyle = '#f2f7fa';
      c.font = `500 146px ${FONT.display}`;
      c.fillText(this.title, w / 2, 248);
      c.letterSpacing = '3px';
      c.font = `400 50px ${FONT.display}`;
      c.fillStyle = 'rgba(190,214,226,0.85)';
      c.fillText(this.subtitle, w / 2, 350);
    });
    const tm = new THREE.MeshBasicMaterial({ map: title, transparent: true, depthWrite: false, color: new THREE.Color(1.25, 1.25, 1.25) });
    put(g, plane(10.5, 2.05, tm), 0, 4.55, R.back + 0.17);
    put(g, box(9.6, 0.025, 0.02, glowA), 0, 3.42, R.back + 0.17);

    // Intro hologram by the entrance.
    const intro = canvasTexture(640, 1000, (c, w, h) => {
      c.fillStyle = 'rgba(8,16,26,0.94)'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(140,220,255,0.025)'; c.fillRect(0, y, w, 1); }
      c.fillStyle = accent; c.fillRect(0, 0, w, 10);
      c.font = `500 28px ${FONT.display}`;
      c.letterSpacing = '9px';
      c.fillText(`HALL ${this.roman}`, 48, 86);
      c.letterSpacing = '0px';
      c.fillStyle = '#f2f7fa';
      c.font = `500 56px ${FONT.display}`;
      let y = drawWrapped(c, this.title, 48, 160, w - 96, 62);
      c.font = `500 28px ${FONT.display}`;
      c.fillStyle = accent;
      y = drawWrapped(c, this.era, 48, y + 6, w - 96, 36);
      c.fillStyle = 'rgba(214,232,240,0.92)';
      c.font = `26px ${FONT.sans}`;
      y += 36;
      for (const p of this.intro) { y = drawWrapped(c, p, 48, y, w - 96, 37) + 20; }
    });
    const totem = new THREE.Group();
    put(totem, cyl(0.42, 0.5, 0.08, M.frame, 32), 0, 0.04, 0);
    put(totem, cyl(0.36, 0.36, 0.012, glowA, 32), 0, 0.086, 0);
    put(totem, plane(1.1, 1.72, new THREE.MeshBasicMaterial({ map: intro })), 0, 1.25, 0);
    for (const y of [0.385, 2.115]) put(totem, box(1.14, 0.018, 0.018, glowA), 0, y, 0);
    for (const x of [-0.57, 0.57]) put(totem, box(0.018, 1.73, 0.018, glowA), x, 1.25, 0);
    put(totem, lightBeam(0.02, 0.4, 0.3, new THREE.Color(accent), 0.25), 0, 0.24, 0, Math.PI, 0, 0);
    put(g, totem, -5.7, 0, 2.3, 0, 0.9, 0);
    this.localCollider(-5.7, 2.3, 1.0, 1.0);

    // A ring of light set into the ceiling.
    const H = R.h - 0.02, lm = glow(0xeaf6ff, 1.5);
    const [x0, x1, z0, z1] = [-6.2, 6.2, -7.4, 2.2];
    put(g, box(x1 - x0, 0.03, 0.14, lm), 0, H, z0);
    put(g, box(x1 - x0, 0.03, 0.14, lm), 0, H, z1);
    put(g, box(0.14, 0.03, z1 - z0, lm), x0, H, (z0 + z1) / 2);
    put(g, box(0.14, 0.03, z1 - z0, lm), x1, H, (z0 + z1) / 2);
  }

  // Register an oriented collider given in hall-local coordinates.
  localCollider(x, z, w, d) {
    const c = this.toWorld(x, z);
    this.museum.addOBB(obb(c.x, c.z, w / 2, d / 2, this.group.rotation.y));
  }

  // Convert local (x,z) to world.
  toWorld(x, z, y = 0) {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld);
  }

  add(def) {
    const museum = this.museum;
    const obj = def.object;
    // local bounds of the object before placement
    obj.updateMatrixWorld(true);
    const lb = new THREE.Box3().setFromObject(obj);
    const size = lb.getSize(new THREE.Vector3());
    const ctr = lb.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    holder.add(obj);
    const [x, z] = def.pos;
    holder.position.set(x, def.y || 0, z);
    holder.rotation.y = def.rot || 0;
    this.group.add(holder);
    holder.updateMatrixWorld(true);
    const wc = holder.localToWorld(ctr.clone()); // where this exhibit's light gathers
    // glow materials flagged with userData.aura (plinth strips, capsule rings) wake with the rest
    obj.traverse((o) => {
      const a = o.isMesh && !Array.isArray(o.material) ? o.material.userData.aura : undefined;
      if (a !== undefined && !o.geometry.attributes.aCenter) aura(o, wc, a);
    });

    this.count++;
    const ex = {
      ...def,
      hall: this,
      object: holder,
      model: obj,
      localBox: lb.clone(),
      cat: def.cat || `MASE ${this.num ? this.roman : '0'}.${String(this.count).padStart(2, '0')}`,
    };
    const accent = def.accent || this.accent || '#7fe3ff';
    const glowA = neon(accent, 1.3);

    // Holographic caption
    if (def.placard !== 'none') {
      const tex = holoPlacardTexture({ title: def.title, date: def.date, short: def.short, cat: ex.cat, accent });
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const p = typeof def.placard === 'object' ? def.placard : {};
      const wallMount = def.wall || p.wall;
      const pg = new THREE.Group();
      const W = 0.54, Hh = 0.36;
      const frame = (parent, z) => {
        for (const y of [-Hh / 2 - 0.008, Hh / 2 + 0.008]) put(parent, box(W + 0.03, 0.012, 0.012, glowA), 0, y, z);
      };
      if (wallMount) {
        put(pg, box(W + 0.04, Hh + 0.04, 0.02, M.frame), 0, 0, 0);
        ex.placardMesh = put(pg, plane(W, Hh, mat), 0, 0, 0.011);
        frame(pg, 0.012);
        pg.position.set(p.x ?? (lb.max.x + 0.45), p.y ?? 1.45, p.z ?? (lb.max.z + 0.02));
      } else {
        // floor emitter projecting a floating caption
        put(pg, cyl(0.15, 0.18, 0.06, M.frame, 24), 0, 0.03, 0);
        put(pg, cyl(0.11, 0.11, 0.01, glowA, 24), 0, 0.065, 0);
        put(pg, aura(lightBeam(0.11, 0.03, 0.88, new THREE.Color(accent), 0.12), wc, 0.25), 0, 0.51, 0);
        const plate = new THREE.Group();
        put(plate, box(W + 0.02, Hh + 0.02, 0.012, M.frame), 0, 0, -0.008);
        ex.placardMesh = put(plate, plane(W, Hh, mat), 0, 0, 0.0);
        frame(plate, 0.002);
        plate.position.set(0, 1.12, 0.0);
        plate.rotation.x = -0.55;
        pg.add(plate);
        pg.position.set(p.x ?? (lb.max.x + 0.4), 0, p.z ?? (lb.max.z + 0.15));
      }
      pg.rotation.y = p.rot || 0;
      holder.add(pg);
    }

    // Floor-standing work sits in a field of light: outline, rising curtain, pool, beam.
    if (!def.wall && def.spot !== false) {
      const w = size.x + 0.5, d = size.z + 0.5, cx = ctr.x, cz = ctr.z;
      const r = Math.max(size.x, size.z) * 0.6 + 0.35;
      // light pool, outline and curtain sleep until a visitor comes near (see AURA)
      const pool = aura(lightPool(r, 0xeaf4ff, 0.07), wc, 0);
      pool.position.set(cx, 0.006, cz);
      holder.add(pool);
      if (def.field !== false) {
        const fy = 0.008;
        put(holder, aura(box(w, 0.008, 0.035, glowA), wc, 0.18), cx, fy, cz - d / 2);
        put(holder, aura(box(w, 0.008, 0.035, glowA), wc, 0.18), cx, fy, cz + d / 2);
        put(holder, aura(box(0.035, 0.008, d, glowA), wc, 0.18), cx - w / 2, fy, cz);
        put(holder, aura(box(0.035, 0.008, d, glowA), wc, 0.18), cx + w / 2, fy, cz);
        const cm = curtainMat(accent);
        const ch = 0.3;
        put(holder, aura(plane(w, ch, cm), wc), cx, ch / 2, cz - d / 2);
        put(holder, aura(plane(w, ch, cm), wc), cx, ch / 2, cz + d / 2);
        put(holder, aura(plane(d, ch, cm), wc), cx - w / 2, ch / 2, cz, 0, Math.PI / 2, 0);
        put(holder, aura(plane(d, ch, cm), wc), cx + w / 2, ch / 2, cz, 0, Math.PI / 2, 0);
      }
      // a small emitter in the ceiling marks every floor piece; a visible beam is opt-in
      const topY = (this.ceilingH || PLAN.room.h) - 0.05;
      if (!this.custom && def.emitter !== false) put(holder, aura(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20), glow(0xeaf6ff, 1.8)), wc, 0.3), cx, topY + 0.02, cz);
      if (def.beam) {
        const beam = lightBeam(0.1, r * 0.85, topY, 0xeaf4ff, 0.03);
        beam.position.set(cx, topY / 2, cz);
        holder.add(beam);
      }
      if (def.shadow !== false) {
        const cs = contactShadow(size.x + 0.5, size.z + 0.5, 0.35);
        cs.position.x = cx; cs.position.z = cz;
        holder.add(cs);
      }
    }

    museum.exhibits.push(ex);
    if (def.update) museum.updaters.push(ex);
    return ex;
  }
}

// ---- proximity light ----------------------------------------------------------------
// Glows around an exhibit wake as a visitor approaches. Each glow mesh carries its
// exhibit's world position as a vertex attribute (so it survives static batching) and
// the shader fades it by distance to the eye, shared through one uniform.
export const AURA = { eye: { value: new THREE.Vector3(0, -999, 0) }, near: 2.0, far: 4.8 };
const auraCache = new Map();
function auraMat(base, idle) {
  const key = `${base.uuid}:${idle}`;
  let m = auraCache.get(key);
  if (!m) {
    m = base.clone();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEye = AURA.eye;
      sh.vertexShader = 'attribute vec2 aCenter;\nuniform vec3 uEye;\nvarying float vAura;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  vAura = mix(${idle.toFixed(3)}, 1.0, 1.0 - smoothstep(${AURA.near.toFixed(2)}, ${AURA.far.toFixed(2)}, distance(aCenter, uEye.xz)));`,
      );
      sh.fragmentShader = 'varying float vAura;\n' + sh.fragmentShader.replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( diffuse * vAura, opacity );',
      );
    };
    m.customProgramCacheKey = () => `aura${idle}`;
    auraCache.set(key, m);
  }
  return m;
}
function aura(mesh, c, idle = 0) {
  const g = mesh.geometry, n = g.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = c.x; a[i * 2 + 1] = c.z; }
  g.setAttribute('aCenter', new THREE.BufferAttribute(a, 2));
  mesh.material = auraMat(mesh.material, idle);
  return mesh;
}

const curtains = new Map();
let curtainTex = null;
function curtainMat(accent) {
  if (!curtains.has(accent)) {
    curtainTex ??= curtainTexture();
    curtains.set(accent, new THREE.MeshBasicMaterial({
      map: curtainTex, color: new THREE.Color(accent), transparent: true, opacity: 0.24, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
  }
  return curtains.get(accent);
}

// ---- the station ---------------------------------------------------------------------

export function buildArchitecture(museum) {
  const rooms = museum.halls.filter((h) => !h.custom);
  const byId = Object.fromEntries(museum.halls.map((h) => [h.id, h]));
  for (const h of rooms) {
    h.wallMat = new THREE.MeshStandardMaterial({
      map: TEX.panel, color: new THREE.Color(0x262a31).lerp(new THREE.Color(h.accent), 0.13), roughness: 0.5, metalness: 0.2,
    });
    h.glowMat = neon(h.accent, 1.45);
  }
  buildRing(museum, rooms, byId);
  for (const h of rooms) buildRoom(museum, h);
  buildAtrium(museum, byId.lobby);
  buildCore(museum, byId.finale);
  buildTimeline(museum);
  buildSigns(museum, rooms);
}

function buildRing(museum, rooms, byId) {
  const P = PLAN, H = P.ringH;
  const outer = ngon(P.ringOut), inner = ngon(P.ringIn);
  const ring = byId.corridor;
  ring.polys = [outer];
  ring.hole = inner;
  const white = M.glow, cyan = glow(0x7fe3ff, 2.2);

  // floor: solid deck, then a strip of glass along the inner wall over open space
  const glassEdge = ngon(P.ringIn + P.glassStrip);
  museum.poly(outer, M.deck, 0, true, [glassEdge]);
  museum.poly(glassEdge, M.window, -0.02, true, [ngon(P.ringIn)]);
  museum.poly(outer, M.hullCeiling, H, false, [inner]);

  // outer wall: one facet per hall, the Atrium gate on facet 0
  for (let k = 0; k < SIDES; k++) {
    const a = outer[(k + SIDES - 1) % SIDES], b = outer[k];
    const room = rooms.find((r) => r.slot === k);
    if (k === 0) {
      const w = museum.wall(a, b, P.atrium.h, [{ c: 8, w: P.gate.w, h: P.gate.h }], { pos: M.hull, neg: M.hull }, { base: { pos: white, neg: white }, cove: { neg: white } });
      museum.portal(w, 8, P.gate.w, P.gate.h, white);
      byId.lobby.gateWall = w;
    } else if (room) {
      const w = museum.wall(a, b, H, [{ c: 8, w: P.door.w, h: P.door.h }], { pos: M.hull, neg: room.wallMat }, { base: { pos: white, neg: room.glowMat }, cove: { pos: cyan, neg: room.glowMat } });
      museum.portal(w, 8, P.door.w, P.door.h, room.glowMat);
      room.doorWall = w;
    }
  }

  // inner wall: glass from deck to ceiling, a hull skirt below and fascia above
  for (let k = 0; k < SIDES; k++) {
    const a = inner[(k + SIDES - 1) % SIDES], b = inner[k];
    const L = halfSide(P.ringIn) * 2;
    let ops = [{ c: L / 2, w: L - 1.0, y0: 0.15, h: 5.4, glass: true, mullion: 2.3 }];
    if (k === P.bridgeFacet) {
      const bw = P.bridge.w;
      ops = [
        { c: (0.5 + L / 2 - bw / 2 - 0.5) / 2, w: L / 2 - bw / 2 - 1.0, y0: 0.15, h: 5.4, glass: true },
        { c: L / 2, w: bw, h: P.bridge.h },
        { c: L - (0.5 + L / 2 - bw / 2 - 0.5) / 2, w: L / 2 - bw / 2 - 1.0, y0: 0.15, h: 5.4, glass: true },
      ];
    }
    const w = museum.wall(a, b, H, ops, { pos: M.hull, neg: M.hull }, { y0: -2.2, cove: { neg: cyan } });
    if (k === P.bridgeFacet) { museum.portal(w, L / 2, P.bridge.w, P.bridge.h, white); museum.bridgeWall = w; }
  }

  // ribs at every corner: pillars against both walls joined by a lit ceiling beam
  const Rv = (ap) => ap / Math.cos(STEP / 2);
  for (let i = 0; i < SIDES; i++) {
    const a = phi(i) - STEP / 2, sx = Math.sin(a), sz = Math.cos(a);
    const r0 = Rv(P.ringIn) + 0.3, r1 = Rv(P.ringOut) - 0.3;
    for (const [r, face] of [[r0, 1], [r1, -1]]) {
      put(museum.root, box(0.62, H, 0.5, M.shell), sx * r, H / 2, sz * r, 0, a, 0);
      put(museum.root, box(0.05, H - 0.9, 0.02, cyan), sx * (r + face * 0.26), H / 2, sz * (r + face * 0.26), 0, a, 0);
      museum.addOBB(obb(sx * r, sz * r, 0.31, 0.25, a));
    }
    const mid = (r0 + r1) / 2, len = r1 - r0 + 0.5;
    put(museum.root, box(0.5, 0.4, len, M.shell), sx * mid, H - 0.2, sz * mid, 0, a, 0);
    put(museum.root, box(0.06, 0.02, len - 0.6, cyan), sx * mid, H - 0.41, sz * mid, 0, a, 0);
  }

  // the bus line: a lit track around the ring with data pulses flowing clockwise
  const track = ngon((P.ringIn + P.glassStrip + P.ringOut) / 2);
  const pulseTex = canvasTexture(512, 16, (g, w, h) => {
    for (const [x, len] of [[30, 60], [190, 26], [300, 90]]) {
      const gr = g.createLinearGradient(x, 0, x + len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x, 3, len, h - 6);
    }
  }, { repeat: [1, 1] });
  const pulseMat = new THREE.MeshBasicMaterial({ map: pulseTex, color: new THREE.Color(0.6, 2.2, 3.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const lineMat = glow(0x3fb8ff, 0.9);
  let u = 0;
  for (let k = 0; k < SIDES; k++) {
    const a = track[(k + SIDES - 1) % SIDES], b = track[k];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
    put(museum.root, box(len + 0.05, 0.006, 0.05, lineMat), cx, 0.004, cz, 0, yaw, 0);
    const geo = new THREE.PlaneGeometry(len, 0.16);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u + uv.getX(i) * (len / 7));
    u += len / 7;
    const strip = new THREE.Mesh(geo, pulseMat);
    strip.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(cx, 0.009, cz);
    holder.rotation.y = yaw;
    holder.add(strip);
    museum.root.add(holder);
  }
  museum.updaters.push({ always: true, update(t, dt) { pulseTex.offset.x -= dt * 0.22; } });
}

function buildRoom(museum, h) {
  const R = PLAN.room;
  const W = (x, z) => pt(h.toWorld(x, z));
  const walls = { pos: h.wallMat, neg: M.hull };
  const lines = { base: { pos: h.glowMat }, cove: { pos: h.glowMat } };
  // side walls run from the ring facet to the back; their +z faces look inward
  museum.wall(W(-R.hw, R.front), W(-R.hw, R.back), R.h, [], walls, lines);
  museum.wall(W(R.hw, R.back), W(R.hw, R.front), R.h, [], walls, lines);
  museum.wall(W(-R.hw, R.back), W(R.hw, R.back), R.h, [], walls, lines);
  museum.poly(h.polys[0], M.deckDark, 0);
  museum.poly(h.polys[0], M.hullDark, R.h, false);
}

function buildAtrium(museum, hall) {
  const A = PLAN.atrium;
  const g = hall.group;
  const P = A.poly.map(([x, z]) => pt(hall.toWorld(x, z)));
  hall.polys = [P];
  const white = M.glow;
  const win = (len) => [{ c: len / 2, w: len - 0.8, y0: 0.5, h: A.h - 1.0, glass: true, mullion: 2.2 }];
  // walls, from the front-left round the back to the front-right
  const n = P.length;
  for (let i = 0; i < n; i++) {
    if (i === n - 1) continue; // the front is the ring's facet 0
    const a = P[i], b = P[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const glassy = [2, 3, 4].includes(i); // the south faces: the limb of Mars and Phobos
    // the polygon winds the other way, so walk each edge backwards to keep +z inside
    museum.wall(b, a, A.h, glassy ? win(len) : [], { pos: M.hull, neg: M.hull }, { base: { pos: white }, cove: { pos: white } });
  }
  // floor, and a ceiling with an oculus over the statue
  const oc = [];
  for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; const v = hall.toWorld(Math.cos(t) * 3.4, Math.sin(t) * 3.4); oc.push([v.x, v.z]); }
  museum.poly(P, M.deck, 0);
  museum.poly(P, M.hullCeiling, A.h, false, [oc]);
  const c = hall.toWorld(0, 0);
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.05, 8, 96), glow(0xd8f4ff, 2.4));
  put(museum.root, ringG, c.x, A.h - 0.05, c.z, Math.PI / 2, 0, 0);
  put(museum.root, plane(6.8, 6.8, M.window), c.x, A.h + 0.4, c.z, -Math.PI / 2, 0, 0);
}

function buildCore(museum, hall) {
  const P = PLAN;
  const poly = ngon(P.core);
  // the bridge from the ring to the Core
  const k = P.bridgeFacet, [nx, nz] = normal(k);
  const r0 = P.core, r1 = P.ringIn, bw = P.bridge.w, bh = P.bridge.h + 0.4;
  const tx = -nz, tz = nx; // tangent
  const corner = (r, s) => [nx * r + tx * s * bw / 2, nz * r + tz * s * bw / 2];
  const bridge = [corner(r0, -1), corner(r1, -1), corner(r1, 1), corner(r0, 1)];
  hall.polys = [poly, bridge];
  museum.poly(bridge, M.deck, 0);
  museum.poly(bridge, M.hullDark, bh, false);
  const bmid = (r0 + r1) / 2, blen = r1 - r0;
  const byaw = phi(k);
  put(museum.root, box(bw + 0.4, 0.5, blen, M.hull), nx * bmid, -0.27, nz * bmid, 0, byaw, 0);
  put(museum.root, box(bw + 0.4, 0.3, blen, M.hull), nx * bmid, bh + 0.17, nz * bmid, 0, byaw, 0);
  for (const s of [-1, 1]) {
    const a = corner(r1, s), b = corner(r0, s);
    museum.wall(s < 0 ? a : b, s < 0 ? b : a, bh, [{ c: blen / 2, w: blen - 0.4, y0: 0.1, h: bh - 0.1, glass: true, mullion: 2.0 }], M.frame, {});
    put(museum.root, box(0.04, 0.02, blen, glow(0x7fe3ff, 2.2)), (a[0] + b[0]) / 2 - tx * s * 0.2, 0.02, (a[1] + b[1]) / 2 - tz * s * 0.2, 0, byaw, 0);
  }

  // the Core: eleven glass facets, a glass floor ring, an oculus
  const L = halfSide(P.core) * 2;
  const white = M.glow, warm = glow(0xf0d9a8, 2.4);
  for (let i = 0; i < SIDES; i++) {
    const a = poly[(i + SIDES - 1) % SIDES], b = poly[i];
    let ops = [{ c: L / 2, w: L - 0.5, y0: 0.15, h: 7.9, glass: true }];
    if (i === k) ops = [{ c: L / 2, w: bw, h: P.bridge.h }];
    const w = museum.wall(a, b, P.coreH, ops, { pos: M.hull, neg: M.hull }, { y0: -1.2, cove: { pos: warm } });
    if (i === k) museum.portal(w, L / 2, bw, P.bridge.h, white);
  }
  const circle = (r, n = 64) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * r, Math.sin(t) * r]; });
  const [g0, g1] = P.coreGlass;
  museum.poly(poly, M.deckDark, 0, true, [circle(g1)]);
  museum.poly(circle(g1), M.window, -0.02, true, [circle(g0)]);
  museum.poly(circle(g0, 48), M.deck, 0);
  put(museum.root, new THREE.Mesh(new THREE.TorusGeometry(g1, 0.03, 6, 96), warm), 0, 0.01, 0, Math.PI / 2, 0, 0);
  put(museum.root, new THREE.Mesh(new THREE.TorusGeometry(g0, 0.03, 6, 96), warm), 0, 0.01, 0, Math.PI / 2, 0, 0);
  museum.poly(poly, M.hullCeiling, P.coreH, false, [circle(3.2)]);
  put(museum.root, new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.05, 8, 96), warm), 0, P.coreH - 0.05, 0, Math.PI / 2, 0, 0);
  // hull below the deck: a faceted keel, lit at the rim
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(P.core / Math.cos(STEP / 2) + 0.2, 1.6, 6, SIDES, 1), M.hull);
  put(museum.root, keel, 0, -1.2 - 3, 0, 0, STEP / 2, 0);
  put(museum.root, new THREE.Mesh(new THREE.TorusGeometry(P.core + 0.3, 0.06, 6, 66), warm), 0, -1.2, 0, Math.PI / 2, 0, 0);
}

// ---- the timeline: twenty dated plates set into the deck along the inner edge --------
const TIMELINE = [
  [1843, 'Ada Lovelace publishes Note G, the first published program'],
  [1890, 'Hollerith punched cards tabulate the U.S. census'],
  [1936, 'Turing describes the universal machine'],
  [1945, 'ENIAC is switched on; it is programmed by hand with cables'],
  [1947, 'A moth is found in the Harvard Mark II: "first actual case of bug"'],
  [1952, 'Grace Hopper\'s A-0 system, an early compiler'],
  [1957, 'FORTRAN: humans write formulas, machines write machine code'],
  [1968, 'NATO conference coins the discipline "software engineering"'],
  [1969, 'Apollo guidance code lands humans on the Moon; UNIX begins'],
  [1972, 'The C language'],
  [1975, 'The Mythical Man-Month: adding people to a late project makes it later'],
  [1983, 'The GNU Project; free software takes shape'],
  [1991, 'Linux, Python and the first web page'],
  [1995, 'Java and JavaScript (the latter written in ten days)'],
  [2001, 'The Agile Manifesto is signed at a ski resort in Utah'],
  [2005, 'Git is written in about two weeks'],
  [2008, 'The great question-and-answer oracles rise'],
  [2014, 'Containers and their orchestrators fill the server halls'],
  [2021, 'The first machine pair-programmers suggest whole lines'],
  [2031, 'Approximate date of the last hand-written line of production code'],
];

function buildTimeline(museum) {
  // one atlas for all twenty plates, so they draw as a single batch
  const cw = 768, chh = 256, cols = 4, rows = 5;
  const atlas = canvasTexture(cw * cols, chh * rows, (g) => {
    TIMELINE.forEach(([year, text], i) => {
      const x = (i % cols) * cw, y = ((i / cols) | 0) * chh;
      g.save(); g.translate(x, y);
      g.fillStyle = '#050c14'; g.fillRect(0, 0, cw, chh);
      g.strokeStyle = 'rgba(127,227,255,0.8)'; g.lineWidth = 4; g.strokeRect(10, 10, cw - 20, chh - 20);
      g.fillStyle = '#9feaff'; g.font = `500 88px ${FONT.display}`; g.letterSpacing = '6px';
      g.fillText(year === 2031 ? 'c. 2031' : String(year), 40, 112);
      g.letterSpacing = '0px';
      g.fillStyle = '#dcebf2'; g.font = `29px ${FONT.sans}`;
      drawWrapped(g, text, 40, 166, cw - 80, 36);
      g.restore();
    });
  });
  const mat = new THREE.MeshBasicMaterial({ map: atlas, color: new THREE.Color(1.1, 1.1, 1.1) });
  const ap = PLAN.ringIn + PLAN.glassStrip + 0.75;
  TIMELINE.forEach((_, i) => {
    const k = 1 + (i >> 1), [nx, nz] = normal(k);
    const along = (i % 2 === 0 ? -1 : 1) * 3.4;
    const tx = -Math.cos(phi(k)), tz = Math.sin(phi(k)); // clockwise tangent
    const geo = new THREE.PlaneGeometry(1.5, 0.5);
    const uv = geo.attributes.uv, u0 = (i % cols) / cols, v0 = 1 - (((i / cols) | 0) + 1) / rows;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) / cols, v0 + uv.getY(j) / rows);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(nx * ap + tx * along, 0.006, nz * ap + tz * along);
    holder.rotation.y = Math.atan2(Math.cos(phi(k)), -Math.sin(phi(k)));
    holder.add(m);
    museum.root.add(holder);
  });
}

// Hall names over each door, on the ring side, as one atlas.
function buildSigns(museum, rooms) {
  const cw = 1280, chh = 320, cols = 2, rows = Math.ceil(rooms.length / 2);
  const atlas = canvasTexture(cw * cols, chh * rows, (g) => {
    rooms.forEach((h, i) => {
      const x = (i % cols) * cw, y = ((i / cols) | 0) * chh;
      g.save(); g.translate(x, y);
      g.textAlign = 'center';
      g.fillStyle = h.accent; g.font = `500 52px ${FONT.display}`; g.letterSpacing = '18px';
      g.fillText(`HALL ${h.roman}`, cw / 2, 78);
      g.letterSpacing = '2px'; g.fillStyle = '#f2f7fa'; g.font = `500 100px ${FONT.display}`;
      g.fillText(h.title, cw / 2, 196);
      g.font = `400 40px ${FONT.display}`; g.fillStyle = 'rgba(190,214,226,0.85)';
      g.fillText(h.era, cw / 2, 270);
      g.restore();
    });
  });
  const mat = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) });
  rooms.forEach((h, i) => {
    const geo = new THREE.PlaneGeometry(4.6, 1.15);
    const uv = geo.attributes.uv, u0 = (i % cols) / cols, v0 = 1 - (((i / cols) | 0) + 1) / rows;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) / cols, v0 + uv.getY(j) / rows);
    const [nx, nz] = normal(h.slot), ap = PLAN.ringOut - WALL_T / 2 - 0.03;
    put(museum.root, new THREE.Mesh(geo, mat), nx * ap, PLAN.door.h + 1.05, nz * ap, 0, phi(h.slot) + Math.PI, 0);
  });
}
