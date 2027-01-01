// Run via Fly SSH. Moderation is never exposed as an HTTP route.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';

const path = process.env.MASE_SQLITE_PATH;
if (!path || !existsSync(path)) throw new Error('Guestbook database not found');
const [action = 'pending', id] = process.argv.slice(2);
const changes = new Map([
  ['approve', 'UPDATE mase_notes SET approved_at=CURRENT_TIMESTAMP WHERE id=? AND approved_at IS NULL'],
  ['withdraw', 'UPDATE mase_notes SET approved_at=NULL WHERE id=? AND approved_at IS NOT NULL'],
  ['delete', 'DELETE FROM mase_notes WHERE id=?'],
]);
const db = new DatabaseSync(path);
try {
  db.exec('PRAGMA busy_timeout = 2000');
  if (action === 'pending' || action === 'public') {
    const filter = action === 'pending' ? 'IS NULL ORDER BY id' : 'IS NOT NULL ORDER BY approved_at DESC, id DESC';
    const rows = db.prepare(`SELECT id, submitted_at, approved_at, message FROM mase_notes
      WHERE approved_at ${filter} LIMIT 100`).all();
    console.table(rows);
  } else if (changes.has(action) && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) {
    const result = db.prepare(changes.get(action)).run(Number(id));
    if (result.changes !== 1) throw new Error('Message not found or already in that state');
    console.log(action, id);
  } else {
    throw new Error('Use pending, public, approve <id>, withdraw <id> or delete <id>');
  }
} finally {
  db.close();
}
