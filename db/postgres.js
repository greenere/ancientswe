import { Pool } from 'pg';

export function openBook(connectionString) {
  const pool = new Pool({
    connectionString, max: 2, idleTimeoutMillis: 5000, connectionTimeoutMillis: 4000, statement_timeout: 4000,
  });
  pool.on('error', () => console.error('Guestbook database connection lost'));
  return {
    async latest() {
      const {rows} = await pool.query(
        'SELECT message FROM mase_notes WHERE approved_at IS NOT NULL ORDER BY approved_at DESC, id DESC LIMIT 12');
      return rows.map(row => row.message);
    },
    async submit(bucket, message) {
      const result = await pool.query(`
        WITH expired AS (DELETE FROM mase_limits WHERE expires_at < now()),
        allowed AS (
          INSERT INTO mase_limits (bucket,total,expires_at) VALUES ($1,1,now()+interval '11 minutes')
          ON CONFLICT (bucket) DO UPDATE SET total=mase_limits.total+1
            WHERE mase_limits.total < 3
          RETURNING bucket
        )
        INSERT INTO mase_notes (message) SELECT $2 FROM allowed`, [bucket,message]);
      return result.rowCount > 0;
    },
  };
}
