// Run in the browser after the museum opens. This uses the live collection
// and collision geometry without moving the visitor or driving their camera.
import * as THREE from 'three';
import { EYE_HEIGHT } from '../src/player/player.js';
import { pushCircle, rayBox } from '../src/world/geom.js';
import { ArtifactOrbit, viewingSpot } from '../src/inspection.js';
import { UPPER, bridgeLift, CORE_RADIUS, RING_INNER, marsLounge, walkPath } from '../src/world/decks.js';
import { buildTours, related } from '../src/tours.js';
import { zhRecord, zhHall } from '../src/i18n/locale.js';
import { words } from '../src/i18n/words.js';
import { views } from '../src/photo.js';
import { M } from '../src/world/materials.js';

// Look down from the upper deck. An interior-only ceiling is invisible
// from this direction, even if it looks solid from inside the room.
function checkRoofs(museum, errors) {
  const skins = [];
  museum.root.traverse(obj => {
    if (obj.isMesh && obj.material === M.roof && !obj.material.transparent) skins.push(obj);
  });
  const cast = new THREE.Raycaster();
  cast.layers.enableAll();
  cast.ray.direction.set(0,-1,0);
  for (const hall of museum.halls.filter(h => !h.level)) {
    const corners = hall.polys[0];
    // Pull the sample points away from the outer edge. The Ring's centre is open.
    const center = hall.toWorld(0,0);
    const ring = hall.id === 'corridor';
    const probes = corners.map(([x,z]) => new THREE.Vector3(x,0,z).lerp(center,ring ? .11 : .3));
    if (!ring) probes.push(center);
    for (const p of probes) {
      cast.ray.origin.set(p.x,UPPER,p.z);
      if (!cast.intersectObjects(skins,false).length) {
        errors.push(hall.id + ' has no opaque roof at ' + [p.x,p.z]);
        break;
      }
    }
  }
}

// Exterior hardware isn't part of the walking collision model. Check the
// rendered vertices separately, allowing for the wall lining at the edges.
function checkHull(museum, errors) {
  const point = new THREE.Vector3();
  const offsets = [[-.19,0],[.19,0],[0,-.19],[0,.19]];
  const reported = new Set();
  museum.hull.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      const height = y >= UPPER/2 ? y - UPPER : y;
      if (height < .1 || height > 3) continue;
      const hall = museum.hallAt(x,z,y);
      if (!hall || reported.has(hall)) continue;
      if (offsets.every(([dx,dz]) => hall.contains(x+dx,z+dz))) {
        errors.push('Exterior hardware inside ' + hall.id + ' at ' + point.toArray());
        reported.add(hall);
      }
    }
  });
}

// The lectern can pass the normal sightline test even when the book faces
// away or the backing board cuts through the printed sides of the pages.
function checkNoteG(ex, eye, errors) {
  const pages = ex.model.getObjectsByProperty('name', 'note-g-page');
  if (pages.length !== 2) errors.push('Note G needs two printed pages');
  const cast = new THREE.Raycaster();
  cast.layers.enableAll();
  for (const page of pages) {
    const { width, height } = page.geometry.parameters;
    for (const [x, y] of [[0,0], [-1,-1], [-1,1], [1,-1], [1,1]]) {
      const point = page.localToWorld(new THREE.Vector3(.48 * x * width, .48 * y * height, 0));
      cast.set(eye, point.sub(eye).normalize());
      const front = cast.intersectObject(ex.hall.group).find(hit => !hit.object.material.transparent);
      if (front?.object !== page) {
        errors.push('Note G has an obscured or reversed page');
        break;
      }
    }
  }
}

function checkOrbit(ex, pose, museum, blocked, errors) {
  const orbit = new ArtifactOrbit(ex, pose, museum);
  const start = orbit.eye.clone(), pitch = orbit.pitch;
  const check = () => {
    const eye = orbit.eye;
    if (museum.hallAt(eye.x, eye.z, ex.hall.level) !== ex.hall ||
        museum.solids(ex.hall.level).some(b => pushCircle(b, eye.x, eye.z, .18)) ||
        eye.y < ex.hall.level + .44 || eye.y >= ex.hall.level + (ex.hall.ceilingH || 6) || blocked(eye)) {
      errors.push(ex.id + ' has an obstructed orbit at ' + eye.toArray());
    }
    if (ex.id === 'note-g') checkNoteG(ex, eye, errors);
  };
  if (ex.wall || ex.sign || ex.orbit === 'fixed') {
    orbit.turn(1, .5);
    if (!orbit.eye.equals(start) || orbit.pitch !== pitch || orbit.yaw !== pose.yaw) errors.push(ex.id + ' should stay fixed');
    return;
  }
  check();
  if (ex.orbit === 'full') {
    for (let i = 0; i < 8; i++) {
      orbit.turn(Math.PI/4, 0);
      check();
    }
    if (Math.abs(orbit.yaw - pose.yaw - 2*Math.PI) > .001 || orbit.eye.distanceTo(start) > .001) {
      errors.push(ex.id + ' cannot be viewed from every side');
    }
  }
  for (const sign of [-1, 1]) {
    orbit.reset();
    orbit.turn(sign * 1.5, 0);
    const arc = Math.abs(orbit.yaw - pose.yaw);
    const limit = ex.orbit === 'page' ? .35 : ex.orbit === 'full' ? Infinity : Math.PI/3;
    if (arc < .05 || arc > limit + .001) errors.push(ex.id + ' has an unexpected viewing arc');
    check();
    orbit.turn(0, sign * 1.3);
    check();
  }
  orbit.reset();
  if (!orbit.eye.equals(start) || orbit.yaw !== pose.yaw || orbit.pitch !== pitch) errors.push(ex.id + ' failed to reset');
}

export function checkAccess(ctx = window.__museum) {
  const { museum, player, findTarget } = ctx;
  const errors = [];
  const routes = museum.halls.filter(h => h.route);
  const ray = new THREE.Vector3();
  checkRoofs(museum, errors);
  checkHull(museum, errors);

  // Check both crossings as well as the room loops, including the seams.
  for (const [x,z,u,v] of [[2,-10,2,-42],[-24,-42,28,-42]]) {
    for (let i=0; i<=650; i++) {
      const px=x+(u-x)*i/650, pz=z+(v-z)*i/650;
      if (!museum.hallAt(px,pz,UPPER) || museum.solids(UPPER).some(b=>pushCircle(b,px,pz,.75))) {
        errors.push('North passage blocked at '+[px,pz]);
        break;
      }
    }
  }
  for (const hall of museum.halls.filter(h => h.wing)) {
    const [x,z] = hall.entry;
    const p = hall.toWorld(x,z);
    if (museum.hallAt(p.x,p.z,UPPER) !== hall) errors.push('Invalid entrance for '+hall.id);
    if (!views.some(v => v.hall === hall.id)) errors.push('Missing photo stop in '+hall.id);
  }
  const ids = new Set();
  for (const ex of museum.exhibits) {
    if (ids.has(ex.id)) errors.push('Duplicate exhibit ID '+ex.id);
    ids.add(ex.id);
    if (ex.hall.id === 'cost' && !ex.source?.[1]?.startsWith('https://')) errors.push('Missing history source for '+ex.id);
  }

  // One through lift, with an uninterrupted walk down the axis from
  // the Atrium gate across both ends of the bridge to the Core.
  const { x, z } = bridgeLift;
  if (museum.lifts.length !== 2 || museum.lifts[0]?.cab !== museum.lifts[1]?.cab ||
      Math.abs(z - (CORE_RADIUS+RING_INNER)/2) > .001) errors.push('Expected one mid-bridge lift');
  for (const level of [0, UPPER]) {
    const port = museum.lifts.find(p => p.level === level);
    for (const approach of [-3.6, 0, 3.6]) {
      const eye = new THREE.Vector3(x,level+EYE_HEIGHT,z+approach);
      ray.set(0,0,approach > 0 ? -1 : 1);
      if (!port || findTarget(eye,ray) !== port) errors.push('Lift unreachable from ' + eye.toArray());
      if (approach === 0 && findTarget(eye,ray.set(0,-1,0)) !== port) errors.push('Lift cannot be called by looking down');
    }
    for (let pz=5; pz<(level ? 16.8 : 29); pz+=.08) {
      if (!museum.hallAt(x,pz,level) || museum.solids(level).some(b=>pushCircle(b,x,pz,.75))) {
        errors.push('Lift axis blocked at ' + [x,level,pz]);
        break;
      }
    }
  }
  for (const seat of museum.seats) {
    const { x, z, level } = seat;
    const aim = new THREE.Vector3(x, level+.46, z);
    let reachable = false;
    for (let i=0; i<32; i++) {
      const a = i*Math.PI/16;
      const eye = new THREE.Vector3(x+2.2*Math.sin(a), level+EYE_HEIGHT, z+2.2*Math.cos(a));
      if (!museum.hallAt(eye.x, eye.z, level) ||
          museum.solids(level).some(b => pushCircle(b, eye.x, eye.z, player.radius))) continue;
      if (findTarget(eye, ray.subVectors(aim, eye).normalize()) === seat) {
        reachable = true;
        break;
      }
    }
    if (!reachable) errors.push('Cannot sit at ' + [x,level,z]);
  }
  // The lounge entry leads between the two pairs of seats.
  for (let z=10; z<23.5; z+=.1) {
    const x = z < 16 ? 0 : marsLounge.x + (z-marsLounge.z)*Math.tan(marsLounge.yaw);
    if (museum.hallAt(x,z,UPPER)?.id !== 'ai' ||
        museum.solids(UPPER).some(b => pushCircle(b,x,z,.75))) {
      errors.push('Mars lounge aisle blocked at ' + [x,z]);
      break;
    }
  }
  for (let i=1; i<walkPath.length; i++) {
    const [x,z] = walkPath[i-1], [u,v] = walkPath[i];
    for (let n=0; n<=100; n++) {
      const px=x+(u-x)*n/100, pz=z+(v-z)*n/100;
      if (museum.hallAt(px,pz,UPPER)?.id !== 'ai' ||
          museum.solids(UPPER).some(b => pushCircle(b,px,pz,.75))) {
        errors.push('Glass Walk blocked at ' + [px,pz]);
        break;
      }
    }
  }
  // Reader navigation uses the current work to locate the stop. A missing
  // accession or a repeated stop would break traversal or trap the visitor.
  for (const [id, [to]] of Object.entries(related)) {
    for (const key of [id, to]) {
      if (!museum.exhibits.some(work => work.id === key)) errors.push('Unknown related object ' + key);
    }
  }
  const deck = museum.halls.find(h => h.id === 'ai');
  if (!deck.windowSeat?.lounge || !museum.seats.includes(deck.windowSeat)) errors.push('Missing lounge seat at the end of the tour');
  for (const h of museum.halls) {
    if (h.quote && (!h.quoteZh?.[0] || !h.quoteZh[1])) errors.push(h.id + ' has no translated wall quotation');
  }
  for (const { title, stops } of buildTours(museum.exhibits)) {
    const works = stops.map(stop => stop.work);
    if (!works.length || works.includes(undefined) || new Set(works).size !== works.length) {
      errors.push(title + ' has missing or repeated stops');
    }
  }
  for (const view of views) {
    if (view.orbit) continue;
    const h = museum.halls.find(h => h.id === view.hall);
    const { x, z } = h.toWorld(view.x, view.z);
    if (museum.hallAt(x, z, h.level) !== h || museum.solids(h.level).some(b => pushCircle(b, x, z, player.radius))) {
      errors.push(view.name + ' has no walkable photo stop');
    }
  }

  for (const hall of routes) {
    const unseen = new Set(museum.targets.filter(ex => ex.hall === hall));
    const start = hall.entry || [0, hall.id === 'ai' ? 5.05 : 6.6];
    let previous = hall.toWorld(start[0], start[1], EYE_HEIGHT);
    const route = hall.route.slice();
    if (hall.spur) route.splice(6, 0, ...hall.spur, hall.spur[0]);
    for (const [x, z] of route) {
      const next = hall.toWorld(x, z, EYE_HEIGHT);
      const steps = Math.ceil(next.distanceTo(previous) * 12);
      for (let i = 0; i <= steps; i++) {
        const eye = previous.clone().lerp(next, i / steps);
        if (museum.solids(hall.level).some(b => pushCircle(b, eye.x, eye.z, .75))) {
          errors.push(hall.id + ' has less than 75 cm of clearance beside the route');
          break;
        }
        for (const ex of unseen) {
          const dir = ray.subVectors(ex.center, eye).normalize();
          if (dir.x * ex.hit.s + dir.z * ex.hit.c < -.4 && findTarget(eye, dir) === ex) unseen.delete(ex);
        }
      }
      previous = next;
    }
    for (const ex of unseen) errors.push(ex.id + ' is unreachable from the walking route');
  }

  for (const ex of museum.targets) {
    const copy = zhRecord(ex);
    if (copy === ex || !copy.title || !copy.date || !copy.long?.length || !zhHall(ex.hall).title)
      errors.push(ex.id + ' has no Chinese catalogue entry');
    if (ex.widget && !words[ex.action]) errors.push(ex.id + ' has no Chinese activity title');
    if (ex.hall.level && ex.collide !== false &&
        !museum.solids(ex.hall.level).some(b => pushCircle(b, ex.center.x, ex.center.z, player.radius))) {
      errors.push(ex.id + ' has no collision at its base');
    }
    const pose = viewingSpot(ex, ctx);
    if (!pose || museum.hallAt(pose.x, pose.z, ex.hall.level) !== ex.hall ||
        museum.solids(ex.hall.level).some(b => pushCircle(b, pose.x, pose.z, player.radius))) {
      errors.push(ex.id + ' has no walkable viewing spot');
      continue;
    }
    // Check the entire model, even the plinth, using a denser grid than the
    // reader. Only a deliberately selected detail can omit part of the model.
    const eye = new THREE.Vector3(pose.x, ex.hall.level + EYE_HEIGHT, pose.z);
    if (ex.id === 'note-g') checkNoteG(ex, eye, errors);
    const { min, max } = ex.localBox.clone();
    if (ex.detail) {
      min.fromArray(ex.detail[0]);
      max.fromArray(ex.detail[1]);
    }
    const obstacles = museum.occluders.concat(museum.targets.filter(o => o !== ex).map(o => o.hit))
      .filter(b => Math.hypot(b.cx - eye.x, b.cz - eye.z) < b.br + 12);
    const blocked = eye => {
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) for (const z of [min.z, max.z]) {
        ray.set(min.x + (max.x-min.x)*i/12, min.y + (max.y-min.y)*j/10, z);
        ray.applyMatrix4(ex.object.matrixWorld).sub(eye);
        const distance = ray.length() - .01;
        ray.normalize();
        if (obstacles.some(b => rayBox(b, eye, ray, distance) >= 0)) return true;
      }
      return false;
    };
    if (blocked(eye)) errors.push(ex.id + ' has a blocked sightline');
    checkOrbit(ex, pose, museum, blocked, errors);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return { routes: routes.length, exhibits: museum.exhibits.length, signs: museum.signs.length, seats: museum.seats.length };
}
