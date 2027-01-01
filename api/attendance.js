import { createHmac } from 'node:crypto';
import { collection } from '../src/i18n/collection.js';
import { halls } from '../src/i18n/locale.js';
import { book } from './guestbook.js';

// Only fixed catalogue keys can ever create a row. Nothing supplied by the
// browser can choose a date, name a visitor or attach text to the counters.
const metrics = new Set(['visit', ...Object.keys(halls).map(id => 'hall:' + id),
  ...Object.keys(collection).map(id => 'artifact:' + id)]);

async function readCounts(req) {
  let size = 0;
  const parts = [];
  for await (const part of req) {
    if ((size += part.length) > 8192) return;
    parts.push(part);
  }
  const data = JSON.parse(Buffer.concat(parts).toString());
  if (!data || typeof data !== 'object' || Array.isArray(data)) return;
  const rows = Object.entries(data);
  if (!rows.length) return;
  for (const [key, pair] of rows) {
    if (!metrics.has(key) || !Array.isArray(pair) || pair.length !== 2) return;
    const [total, first] = pair;
    if (!Number.isInteger(total) || total < 1 || total > (key === 'visit' ? 1 : 30)
      || (first !== 0 && first !== 1)) return;
  }
  return rows;
}

// In-memory burst limit, separate from the much lower guestbook limit.
const bursts = new Map();
let minute;
function busy(req) {
  const now = Math.floor(Date.now() / 60000);
  if (minute !== now) { bursts.clear(); minute = now; }
  const address = process.env.FLY_APP_NAME ? req.headers['fly-client-ip'] : req.socket.remoteAddress;
  const key = createHmac('sha256', process.env.MASE_RATE_SECRET)
    .update('counts|' + now + '|' + (address || 'unknown')).digest('hex');
  const n = bursts.get(key) || 0;
  if (n >= 120 || (!n && bursts.size >= 10000)) return true;
  bursts.set(key, n + 1);
  return false;
}

export default async function attendance(req, res) {
  const end = status => res.writeHead(status, { 'Cache-Control': 'no-store' }).end();
  if (!book?.count) return end(404);
  const allowed = process.env.MASE_ALLOWED_ORIGIN;
  if (allowed) {
    res.setHeader('Vary', 'Origin');
    if (req.headers.origin !== allowed) return end(403);
    res.setHeader('Access-Control-Allow-Origin', allowed);
  } else if (req.headers['sec-fetch-site'] === 'cross-site') return end(403);
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return end(204);
  }
  if (req.method !== 'POST') return end(405);
  if (req.headers['content-type']?.split(';')[0] !== 'text/plain') return end(415);
  if (Number(req.headers['content-length']) > 8192) return end(413);
  if (busy(req)) return end(429);
  const rows = await readCounts(req).catch(() => null);
  if (!rows) return end(400);
  try {
    book.count(rows);
    return end(204);
  } catch {
    return end(503);
  }
}
