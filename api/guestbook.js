import { createHmac } from 'node:crypto';
import { Pool } from 'pg';
import { bookEnabled } from '../scripts/site.js';

let pool;
function database() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.MASE_DATABASE_URL,
      max: 2, idleTimeoutMillis: 5000, connectionTimeoutMillis: 4000, statement_timeout: 4000,
    });
    pool.on('error', () => console.error('Guestbook database connection lost'));
  }
  return pool;
}

// Vercel provides parsed bodies. The development server provides a stream.
async function readMessage(req) {
  if (Number(req.headers['content-length']) > 2048) return null;
  let body = req.body;
  if (body === undefined) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 2048) return null;
      chunks.push(chunk);
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  if (typeof body?.message !== 'string' || Object.keys(body).length !== 1) return null;
  const text = body.message.trim().normalize('NFC').replace(/[\r\n]+/g,' ');
  if (!text || [...text].length > 160 || /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text)) return null;
  return text;
}

export default async function guestbook(req, res) {
  const send = (code, data = {}) => {
    res.writeHead(code, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
    res.end(JSON.stringify(data));
  };
  if (!bookEnabled) return send(503);
  const allowed = process.env.MASE_ALLOWED_ORIGIN;
  if (allowed) {
    res.setHeader('Vary', 'Origin');
    if (req.headers.origin === allowed) {
      res.setHeader('Access-Control-Allow-Origin', allowed);
    } else if (req.headers.origin || req.method !== 'GET') {
      return send(403);
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return res.writeHead(204).end();
    }
  } else if (req.headers['sec-fetch-site'] === 'cross-site') {
    return send(403);
  }
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return send(405);
  }
  try {
    if (req.method === 'GET') {
      const {rows} = await database().query(
        'SELECT message FROM mase_notes WHERE approved_at IS NOT NULL ORDER BY approved_at DESC, id DESC LIMIT 12');
      return send(200, { entries: rows.map(row => row.message) });
    }
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return send(415);
    const message = await readMessage(req).catch(()=>null);
    if (!message) return send(400);

    // Only trust a proxy's address header on its own platform.
    const address = process.env.FLY_APP_NAME ? req.headers['fly-client-ip']
      : process.env.VERCEL === '1' ? req.headers['x-real-ip'] : req.socket.remoteAddress;
    const period = Math.floor(Date.now()/600000);
    const bucket = createHmac('sha256',process.env.MASE_RATE_SECRET)
      .update(period+'|'+(address || 'unknown')).digest('hex');
    const result = await database().query(`
      WITH expired AS (DELETE FROM mase_limits WHERE expires_at < now()),
      allowed AS (
        INSERT INTO mase_limits (bucket,total,expires_at) VALUES ($1,1,now()+interval '11 minutes')
        ON CONFLICT (bucket) DO UPDATE SET total=mase_limits.total+1
          WHERE mase_limits.total < 3
        RETURNING bucket
      )
      INSERT INTO mase_notes (message) SELECT $2 FROM allowed`, [bucket,message]);
    if (!result.rowCount) return send(429);
    return send(202, { pending: true });
  } catch {
    console.error('Guestbook request failed');
    return send(503);
  }
}
