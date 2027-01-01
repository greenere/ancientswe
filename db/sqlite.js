import { DatabaseSync } from 'node:sqlite';

// A single Fly Machine owns this volume. Open and check it before accepting traffic.
export function openBook(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 2000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS mase_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 160),
      submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      approved_at TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS mase_public_notes ON mase_notes(approved_at DESC, id DESC)
      WHERE approved_at IS NOT NULL;
    CREATE TABLE IF NOT EXISTS mase_limits (
      bucket TEXT PRIMARY KEY,
      total INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS mase_expiry ON mase_limits(expires_at);
    CREATE TABLE IF NOT EXISTS mase_attendance (
      day TEXT NOT NULL,
      metric TEXT NOT NULL,
      total INTEGER NOT NULL,
      browsers INTEGER NOT NULL,
      PRIMARY KEY(day, metric)
    ) STRICT, WITHOUT ROWID;
  `);
  const latest = db.prepare(`SELECT message FROM mase_notes WHERE approved_at IS NOT NULL
    ORDER BY approved_at DESC, id DESC LIMIT 12`);
  const clean = db.prepare('DELETE FROM mase_limits WHERE expires_at < unixepoch()');
  const count = db.prepare(`INSERT INTO mase_limits(bucket,total,expires_at) VALUES (?,1,unixepoch()+660)
    ON CONFLICT(bucket) DO UPDATE SET total=total+1 WHERE total < 3`);
  const insert = db.prepare('INSERT INTO mase_notes(message) VALUES (?)');
  const add = db.prepare(`INSERT INTO mase_attendance VALUES (date('now'), ?, ?, ?)
    ON CONFLICT(day,metric) DO UPDATE SET
      total=total+excluded.total, browsers=browsers+excluded.browsers`);
  function transaction(write) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }
  return {
    latest: () => latest.all().map(row => row.message),
    count(rows) {
      transaction(() => {
        for (const [key, [total, browsers]] of rows) add.run(key, total, browsers);
      });
    },
    submit(bucket, message) {
      // Keep the limit and the new note atomic, even across restarts.
      return transaction(() => {
        clean.run();
        const allowed = count.run(bucket).changes > 0;
        if (allowed) insert.run(message);
        return allowed;
      });
    },
    close: () => db.close(),
  };
}
