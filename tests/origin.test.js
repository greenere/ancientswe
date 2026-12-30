import test from 'node:test';
import assert from 'node:assert/strict';

test('the split guestbook only accepts posts from the configured browser origin', async () => {
  const origin = 'https://greenere.github.io';
  process.env.MASE_DATABASE_URL = 'postgres://localhost/test';
  process.env.MASE_RATE_SECRET = 'test-only';
  process.env.MASE_ALLOWED_ORIGIN = origin;
  const { default: handle } = await import('../api/guestbook.js');

  async function send(method, from) {
    const result = { headers: {} };
    await handle({ method, headers: { origin: from, 'sec-fetch-site': 'cross-site' } }, {
      setHeader(name, value) { result.headers[name] = value; },
      writeHead(status) { result.status = status; return this; },
      end() {},
    });
    return result;
  }
  const preflight = await send('OPTIONS', origin);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['Access-Control-Allow-Origin'], origin);
  assert.equal(preflight.headers['Access-Control-Allow-Headers'], 'Content-Type');
  assert.equal((await send('POST', origin)).status, 415);
  for (const from of [undefined, 'null', 'https://greenere.github.io.example.com']) {
    const blocked = await send('POST', from);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers['Access-Control-Allow-Origin'], undefined);
  }
});
