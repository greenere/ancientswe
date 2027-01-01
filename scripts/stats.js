// The public endpoint is write-only. Run this report as the volume owner.
import { execFileSync } from 'node:child_process';
import { collection } from '../src/i18n/collection.js';
import { halls } from '../src/i18n/locale.js';

const range = process.argv[2] ?? '7';
const date = /^\d{4}-\d\d-\d\d$/.test(range);
if (process.argv.length > 3 || (date
  ? !Number.isFinite(Date.parse(range)) || new Date(range).toISOString().slice(0, 10) !== range
  : !/^[1-9]\d?$/.test(range))) {
  throw Error('Usage: npm run stats [-- 1–99 | YYYY-MM-DD]');
}

const path = process.env.MASE_SQLITE_PATH;
if (path) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    report(db);
  } finally { db.close(); }
} else {
  const app = process.env.MASE_FLY_APP || 'greenere-mase-api';
  if (!/^[a-z][a-z0-9-]{1,60}[a-z0-9]$/.test(app)) throw Error('Invalid Fly app');
  const wake = await fetch('https://' + app + '.fly.dev/api/attendance', {
    method: 'OPTIONS', headers: { Origin: 'https://greenere.github.io' },
    signal: AbortSignal.timeout(30000), redirect: 'error',
  });
  if (wake.status !== 204) throw Error('Could not wake the Fly API');
  execFileSync('fly', ['ssh', 'console', '-a', app, '-u', 'node', '-C',
    'node /app/scripts/stats.js ' + range], { stdio: 'inherit' });
}

function report(db) {
  const end = date ? Date.parse(range) : Date.now();
  const daily = new Map();
  for (let i = (date ? 1 : Number(range)) - 1; i >= 0; i--) {
    const day = new Date(end - i * 86400000).toISOString().slice(0, 10);
    daily.set(day, { day, browsers: 0, visits: 0, hallEntries: 0, artifactOpens: 0, distinctArtifacts: 0 });
  }
  const days = [...daily.keys()];
  const last = days.at(-1);
  const rows = db.prepare('SELECT * FROM mase_attendance WHERE day BETWEEN ? AND ?').all(days[0], last);
  const rooms = new Map(), works = new Map();
  for (const { day, metric, total, browsers } of rows) {
    const summary = daily.get(day);
    if (metric === 'visit') {
      summary.browsers = browsers;
      summary.visits = total;
      continue;
    }
    const [type, id] = metric.split(':');
    const hall = type === 'hall';
    if (hall) {
      if (id !== 'lobby' && id !== 'corridor') summary.hallEntries += total;
    } else {
      summary.artifactOpens += total;
      summary.distinctArtifacts++;
    }
    const ranking = hall ? rooms : works;
    const title = hall ? halls[id]?.[0] : collection[id]?.title;
    const item = ranking.get(id) || { id, title: title || id, total: 0, browsers: 0 };
    item.total += total;
    // Never present a sum of daily browser counts as unique visitors.
    if (day === last) item.browsers = browsers;
    ranking.set(id, item);
  }
  console.log('UTC · hallEntries excludes the Atrium and Ring');
  console.table([...daily.values()]);
  for (const [label, ranking] of [['Hall and space entries', rooms], ['Artifact opens', works]]) {
    if (!ranking.size) continue;
    console.log(label + ' · totals for this period · browsers on ' + last);
    console.table([...ranking.values()].sort((a,b) => b.total - a.total || a.id.localeCompare(b.id)));
  }
}
