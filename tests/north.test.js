import assert from 'node:assert/strict';
import test from 'node:test';
import { works } from '../src/i18n/wing.js';
import { collection } from '../src/i18n/collection.js';
import { words } from '../src/i18n/words.js';
import { buildTours, related } from '../src/tours.js';
import { activity } from '../src/exhibits/wing-activities.js';

test('the north tour covers the three rooms and leaves the first visit intact', () => {
  const tours = buildTours(Object.keys(collection).map(id => ({id})));
  assert.ok(tours[0].firstVisit);
  const visit = tours.find(t => t.north);
  assert.deepEqual(visit.stops.map(({work}) => work.id),
    ['construction','forum','handoff','computers','orbiter']);
  assert.equal(related.pipeline[0], 'dead-link');
  assert.equal(related.cat[0], 'pipeline');
});

test('new records pair both languages and an activity with its translated button', () => {
  const exhibits = Object.values(works);
  assert.equal(exhibits.length, 26);
  assert.equal(exhibits.filter(ex => ex.action).length, 15);
  for (const ex of exhibits) {
    const zh = collection[ex.id];
    assert.equal(zh.long.length, ex.long.length, ex.id);
    assert.equal(!!activity(ex.id, {}), !!ex.action, ex.id);
    if (ex.action) assert.ok(words[ex.action], ex.action);
    if (ex.source) assert.equal(new URL(ex.source[1]).protocol, 'https:');
  }
});

test('the accident gallery documents each case and keeps treatment records non-interactive', () => {
  for (const id of ['mariner','therac','ariane','knight','orbiter']) assert.ok(works[id].source, id);
  assert.equal(works.therac.action, undefined);
  assert.equal(works.orbiter.long[0], 'It was supposed to be here.');
  assert.equal(collection.orbiter.long[0], '它本该在这里。');
});
