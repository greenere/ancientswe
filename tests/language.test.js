import test from 'node:test';
import assert from 'node:assert/strict';
import { collection } from '../src/i18n/collection.js';
import { onLanguage, switchLanguage, record, tr } from '../src/i18n/locale.js';
import { activityText, msg } from '../src/i18n/activities.js';
import { words } from '../src/i18n/words.js';
import { buildTours, related } from '../src/tours.js';
import { views } from '../src/photo.js';
import { chapters } from '../src/world/decks.js';

test('the welcome tour reaches the window and free visits have bilingual clues', () => {
  const tours = buildTours(Object.keys(collection).map(id => ({ id })));
  const featured = tours.filter(tour => tour.firstVisit);
  assert.equal(featured.length, 1);
  const [first] = featured;
  const stops = first.stops.map(({ work }) => work.id);
  assert.equal(first.lounge, true);
  assert.equal(stops[0], 'standup');
  assert.deepEqual(stops.slice(-3), ['last-review', 'legacy-human', 'ticket-for-two']);
  assert.ok(stops.indexOf('last-line') > stops.indexOf('maintainer'));
  for (const [from,[to,en,zh]] of Object.entries(related)) {
    assert.ok(collection[from] && collection[to] && from !== to, from);
    assert.ok(en && /\p{Script=Han}/u.test(zh), from);
  }
});

test('every Chinese reading has a label, source and readable paragraphs', () => {
  for (const [id, item] of Object.entries(collection)) {
    assert.ok(item.title && item.date && item.provenance, id);
    assert.ok(item.long.length && item.long.every(p => p.trim().length), id);
    assert.match(item.long[0], /\p{Script=Han}/u, id);
  }
});

test('welcome and directory wall headings match the Chinese exhibit records', () => {
  assert.equal(collection.welcome.title, '合成时代以前');
  assert.equal(words['BEFORE THE SYNTHESIS'], collection.welcome.title);
  assert.equal(words['VISITOR GUIDE'], collection.directory.title);
});

test('the last seat tour keeps the repair branch and the night porter in context', () => {
  const exhibits = Object.keys(collection).map(id => ({ id }));
  const tour = buildTours(exhibits).find(t => t.title === 'The last seat');
  const clue = id => words[tour.stops.find(stop => stop.work.id === id).note];
  assert.match(clue('commit-graph'), /紧急修复分支/);
  assert.match(clue('legacy-human'), /夜班门卫/);
  assert.match(collection['legacy-human'].long[0], /夜班门卫/);
});

test('every tour stop, chapter and camera view has a Chinese entry', () => {
  const exhibits = Object.keys(collection).map(id => ({ id }));
  for (const route of buildTours(exhibits)) {
    assert.ok(words[route.title] && words[route.summary], route.title);
    for (const { note, work } of route.stops) {
      assert.ok(work && words[note], note);
    }
  }
  for (const view of views) assert.ok(words[view.name], view.name);
  for (const chapter of chapters) assert.ok(words[chapter.title], chapter.title);
});

test('a change of language preserves the source record and live values', () => {
  const original = Object.freeze({ id: 'note-g', title: 'Note G' });
  const changes = [];
  const stop = onLanguage(() => changes.push(record(original).title));
  const stamp = msg('stamp','No ship lost. The blue sail carries the final receipt.','Relay');
  switchLanguage();
  try {
    assert.equal(record(original).title, '注释 G');
    assert.equal(tr('Museum guide'), '博物馆导览');
    assert.equal(tr('TypeScript'), 'TypeScript');
    assert.match(activityText(stamp), /中继站/);
    assert.equal(activityText(msg('stage',3,7)), '第 3 步，共 7 步');
  } finally {
    stop();
    switchLanguage();
  }
  assert.deepEqual(changes, ['注释 G']);
  assert.equal(record(original), original);
  assert.equal(activityText(stamp), 'No ship lost. The blue sail carries the final receipt.  Relay stamp earned.');
});

test('each accession and interface message has a pair of readings',async()=>{
  const {english}=await import('../src/i18n/collection.js');
  const {messages}=await import('../src/i18n/words.js');
  assert.deepEqual(Object.keys(english).sort(),Object.keys(collection).sort());
  assert.equal(Object.keys(english).length,167);
  for (const [id,ex] of Object.entries(english)) {
    assert.ok(ex.title && ex.date && ex.short && ex.long?.every(line=>line.trim()),id);
    assert.ok(collection[id].long?.length,id);
  }
  for(const [id,pair] of Object.entries(messages)) {
    assert.ok(pair.length===2 && pair.every(label=>typeof label==='string' && label.trim()),id);
    assert.equal(words[pair[0]],pair[1],id);
  }
});
