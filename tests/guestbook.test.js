import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { Client, Pool } from 'pg';

// Use one transaction and an isolated schema, never the museum's live tables.
// The transaction also lets this test exercise the exact published schema.
test('guestbook moderation, validation and submission limit', {
  skip: !process.env.MASE_TEST_DATABASE_URL && 'Set MASE_TEST_DATABASE_URL to a disposable PostgreSQL database',
}, async t => {
  const db = new Client({connectionString:process.env.MASE_TEST_DATABASE_URL});
  await db.connect();
  t.after(async()=>{ await db.query('ROLLBACK'); await db.end(); });
  await db.query('BEGIN');
  await db.query('CREATE SCHEMA guestbook_test');
  await db.query('SET LOCAL search_path TO guestbook_test');
  await db.query(await readFile(new URL('../db/guestbook.sql',import.meta.url),'utf8'));
  t.mock.method(Pool.prototype, 'query', (sql, values)=>db.query(sql,values));
  process.env.MASE_DATABASE_URL = process.env.MASE_TEST_DATABASE_URL;
  process.env.MASE_RATE_SECRET = 'test-only';
  const {default:handle} = await import('../api/guestbook.js');

  async function send(method, body, parsed=false) {
    const req = Readable.from([Buffer.from(JSON.stringify(body) || '')]);
    req.method = method;
    req.socket = {remoteAddress:'127.0.0.1'};
    req.headers = {'content-type':'application/json'};
    if (parsed) req.body = body;
    const result = {};
    await handle(req, {
      setHeader(){}, writeHead(status){ result.status = status; },
      end(json){ result.json = JSON.parse(json); },
    });
    return result;
  }

  assert.equal((await send('PUT')).status,405);
  for (const message of ['', '   ', 'a'.repeat(161), 4, 'a\0b']) {
    assert.equal((await send('POST',{message})).status,400);
  }
  assert.equal((await send('POST',{message:'Bypass',approved_at:true})).status,400);
  const message = '火星 · <b>plain text</b>';
  assert.equal((await send('POST',{message})).status,202);
  assert.deepEqual((await send('GET')).json.entries,[]);
  await db.query('UPDATE mase_notes SET approved_at=now()');
  assert.deepEqual((await send('GET')).json.entries,[message]);
  for (const status of [202,202,429]) {
    assert.equal((await send('POST',{message:'queued'},true)).status,status);
  }
  assert.deepEqual((await send('GET')).json.entries,[message]);
  assert.equal((await db.query('SELECT * FROM mase_notes')).rowCount,3);
});
