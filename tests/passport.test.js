import test from 'node:test';
import assert from 'node:assert/strict';
import { Passport } from '../src/passport.js';
import { obb } from '../src/world/geom.js';
import { neighbours } from '../src/world/warmup.js';

const hall={id:'web',level:16};
const pose={x:1,z:3,yaw:.88,pitch:.27};
const museum={halls:[hall],hallAt:()=>hall,solids:()=>[]};

test('return poses must belong to a walkable spot on the correct floor',()=>{
  const pass=new Passport();
  pass.arrival(hall,pose);
  assert.deepEqual(pass.resume(museum),{hall,pose});
  assert.equal(pass.resume({...museum,solids:()=>[obb(1,3,.8,.5,0,16,18)]}),undefined);
  assert.equal(pass.resume({...museum,hallAt:()=>null}),undefined);
  for (const last of [{...pose,room:'gone'},{...pose,room:'web',yaw:'0'},{...pose,room:'web',pitch:Infinity}]) {
    pass.restore({last});
    assert.equal(pass.resume(museum),undefined);
  }
});

test('session fallback keeps bookmarks, deduplicates stamps and only completes visited tours',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){ throw Error('blocked'); }});
  t.after(()=>{
    if (old) Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  });
  const pass=new Passport();
  const a={id:'cat',hall}, b={id:'forum',hall};
  const tour={id:'north',stops:[{work:a},{work:b}]};
  pass.read(a);
  pass.read(b,tour);
  pass.read(b,tour);
  pass.toggle(b.id);
  pass.photo('view/internet');
  assert.equal(pass.persistent,false);
  assert.equal(pass.completed.size,0);
  pass.read(a,tour);
  assert.equal(pass.completed.size,1);
  assert.equal(pass.saved.size,1);
  assert.equal(pass.rooms.size,1);
  assert.equal(pass.days.size,1);
  assert.equal(pass.seen.size,2);
  pass.clear();
  for(const set of [pass.saved,pass.photos,pass.seen,pass.completed,pass.rooms,pass.days]) assert.equal(set.size,0);
});

test('preloading follows adjoining galleries and the two closest ring doors',()=>{
  const halls=['cards','glass','tongues','hunt'].map((id,i)=>({id,slot:i+1,doorBox:{distanceToPoint:()=>4-i}}));
  const ids=h=>neighbours(h,halls).map(x=>x.id);
  assert.deepEqual(ids(halls[1]),['cards','tongues']);
  assert.deepEqual(ids({id:'corridor'}),['hunt','tongues']);
  assert.deepEqual(neighbours({id:'ai'},[hall,...halls]),[hall]);
});
