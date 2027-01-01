import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('SQLite keeps the review queue and submission limits across Fly restarts', {
  skip: Number(process.versions.node.split('.')[0]) < 24 && 'Use Node 24 or newer for the Fly backend',
}, async t => {
  const { openBook } = await import('../db/sqlite.js');
  const dir = await mkdtemp(join(tmpdir(), 'mase-sqlite-'));
  const path = join(dir, 'guestbook.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const moderate = (...args) => execFileSync(process.execPath, ['scripts/moderate.js', ...args], {
    env: { ...process.env, MASE_SQLITE_PATH: path }, encoding: 'utf8',
  });

  let book = openBook(path);
  assert.throws(() => book.submit('first', ''), /CHECK/);
  assert.equal(book.submit('first', '火星来信'), true);
  assert.deepEqual(book.latest(), []);
  book.close();
  book = openBook(path);
  t.after(() => book.close());
  assert.match(moderate('pending'), /火星来信/);
  assert.deepEqual(book.latest(), []);
  moderate('approve', '1');
  assert.deepEqual(book.latest(), ['火星来信']);
  for (const allowed of [true, true, false]) assert.equal(book.submit('first', 'hello'), allowed);
  assert.equal(book.submit('second', 'hello'), true);
  assert.deepEqual(book.latest(), ['火星来信']);
  moderate('withdraw', '1');
  assert.deepEqual(book.latest(), []);
  moderate('delete', '1');
  assert.doesNotMatch(moderate('pending'), /火星来信/);
});
