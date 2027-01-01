// Local museum by default. The optional Fly service exposes only the API.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page, siteFiles, bookEnabled } from './scripts/site.js';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const apiOnly = process.env.MASE_API_ONLY === '1';
if (apiOnly && !bookEnabled) throw new Error('Configure a guestbook database and MASE_RATE_SECRET before starting the API');
const { default: guestbook, book } = bookEnabled ? await import('./api/guestbook.js') : {};
const attendance = book?.count && (await import('./api/attendance.js')).default;
const host = apiOnly ? '0.0.0.0' : 'localhost';
let port = Number(process.env.PORT) || 8080;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/api/guestbook' && guestbook) return await guestbook(req, res);
    if (path === '/api/attendance' && attendance) return await attendance(req, res);
    if (apiOnly) return res.writeHead(404).end();
    if (path.endsWith('/')) path += 'index.html';
    const relative = normalize(path).slice(1);
    if (!siteFiles.includes(relative.split('/')[0]) && !relative.startsWith('tests/')) {
      res.writeHead(404).end(); return;
    }
    const file = join(root, relative);
    const s = await stat(file);
    if (!s.isFile()) throw new Error('not a file');
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(relative === 'index.html' ? page(await readFile(file, 'utf8'), bookEnabled, '', !!attendance) : await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
});

server.on('error', error => {
  if (error.code !== 'EADDRINUSE' || process.env.PORT || apiOnly || port >= 8090) throw error;
  console.log(`Port ${port} is busy. Trying ${++port}.`);
  server.listen(port, host);
});
server.on('listening', () => console.log(`${apiOnly ? 'API' : 'Museum'} open at http://${host}:${port}/`));
server.listen(port, host);
