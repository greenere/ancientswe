import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createCounter } from '../src/attendance.js';

function browser() {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
  const posts = [];
  let time = Date.parse('2027-01-01T10:00Z');
  return { posts, storage, advance: ms => time += ms,
    open: () => createCounter(storage, batch => posts.push(batch), () => time) };
}
const glass = { id: 'glass' };
const emacs = { id: 'emacs', hall: glass };

test('only real visits, hall transitions and opened works count, with local daily deduplication', () => {
  const b = browser();
  const c = b.open();
  c.hall(glass);
  c.flush();
  assert.deepEqual(b.posts, []);
  c.enter();
  c.enter();
  c.hall(glass);
  c.hall(glass);
  c.inspect({ sign: true, id: 'glass-intro', hall: glass });
  c.inspect(emacs);
  c.inspect(emacs);
  c.hall({ id: 'corridor' });
  c.hall(glass);
  c.flush();
  assert.deepEqual(b.posts.pop(), { visit: [1,1], 'hall:glass': [2,1],
    'hall:corridor': [1,1], 'artifact:emacs': [2,1] });
  const reload = b.open();
  reload.enter();
  reload.hall(glass);
  reload.flush();
  assert.equal(b.posts.length, 0);
  b.advance(30 * 60000);
  const later = b.open();
  later.enter();
  later.inspect(emacs);
  later.flush();
  assert.deepEqual(b.posts.pop(), { visit: [1,0], 'hall:glass': [1,0], 'artifact:emacs': [1,0] });
  b.advance(86400000);
  later.inspect(emacs);
  later.flush();
  assert.deepEqual(b.posts.pop(), { visit: [1,1], 'hall:glass': [1,1], 'artifact:emacs': [1,1] });
});

test('opting out discards pending counts and persists across tabs and reloads', () => {
  const b = browser();
  const first = b.open(), second = b.open();
  first.enter();
  first.inspect(emacs);
  second.enter();
  second.enable(false);
  first.flush();
  const c = b.open();
  c.enter();
  c.inspect(emacs);
  c.flush();
  assert.equal(b.posts.length, 0);
  c.enable(true);
  c.flush();
  assert.deepEqual(b.posts.pop(), { visit: [1,1], 'hall:glass': [1,1] });
  b.storage.setItem = () => { throw Error('blocked'); };
  c.enable(false);
  c.inspect(emacs);
  c.flush();
  assert.equal(b.posts.length, 0);
});

test('only allowlisted aggregates persist, with no public read route or guestbook changes', {
  skip: Number(process.versions.node.split('.')[0]) < 24 && 'Use Node 24 or newer for SQLite',
}, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'mase-attendance-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'test.sqlite');
  delete process.env.MASE_DATABASE_URL;
  process.env.MASE_SQLITE_PATH = path;
  process.env.MASE_RATE_SECRET = 'local-test';
  const origin = process.env.MASE_ALLOWED_ORIGIN = 'https://greenere.github.io';
  const { default: handle } = await import('../api/attendance.js');
  const { book } = await import('../api/guestbook.js');
  async function send(data, method = 'POST', from = origin) {
    const req = Readable.from([Buffer.from(JSON.stringify(data))]);
    req.headers = { origin: from, 'content-type': 'text/plain;charset=UTF-8' };
    req.method = method;
    req.socket = { remoteAddress: '127.0.0.1' };
    let code;
    await handle(req, { setHeader(){}, writeHead(status){ code = status; return this; }, end(){} });
    return code;
  }
  assert.equal(await send({}, 'OPTIONS'), 204);
  assert.equal(await send({}, 'GET'), 405);
  assert.equal(await send({visit:[1,1]}, 'POST', origin + '.example'), 403);
  for (const bad of [{}, null, { visit:[1,1], id:'x' }, { 'hall:made-up':[1,1] },
    { visit:[3,1] }, { visit:[1,2] }, { 'artifact:emacs':[1.1,0] }, { message:'A'.repeat(9000) }]) {
    assert.equal(await send(bad), 400);
  }
  assert.equal(await send({ visit:[1,1], 'hall:glass':[1,1], 'artifact:emacs':[2,1] }), 204);
  assert.equal(await send({ 'artifact:emacs':[1,0] }), 204);
  assert.deepEqual(book.latest(), []);
  book.close();
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(path, {readOnly:true});
  const rows = db.prepare('SELECT * FROM mase_attendance ORDER BY metric').all();
  db.close();
  assert.deepEqual(rows.map(({metric,total,browsers}) => [metric,total,browsers]),
    [['artifact:emacs',3,1], ['hall:glass',1,1], ['visit',1,1]]);
  assert.deepEqual(Object.keys(rows[0]), ['day','metric','total','browsers']);
  const report = execFileSync(process.execPath, ['scripts/stats.js',rows[0].day], {encoding:'utf8'});
  assert.match(report, /emacs/);
  assert.match(report, /发光的玻璃/);
  for (let i = 0; i < 120; i++) await send({});
  assert.equal(await send({}), 429);
});
