import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { migrationChecksums } from './checksum';
import { pool } from '../src/lib/server/db';
import { loadEnvironment } from './env';
loadEnvironment();
async function main() {
  const db = await pool().connect();
  try {
    await db.query('SELECT pg_advisory_lock(291118007)');
    await db.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const directory = resolve(process.cwd(), 'database/migrations');
    for (const file of (await readdir(directory)).filter((f) => /^\d+.*\.sql$/.test(f)).sort()) {
      const sql = await readFile(resolve(directory, file), 'utf8');
      const { canonical: checksum, accepted } = migrationChecksums(sql);
      const existing = await db.query('SELECT checksum FROM schema_migrations WHERE name=$1', [
        file,
      ]);
      if (existing.rows.length) {
        if (!accepted.has(existing.rows[0].checksum))
          throw new Error(`Applied migration ${file} changed; add a new migration instead.`);
        console.log(`Already applied ${file}`);
        continue;
      }
      await db.query('BEGIN');
      try {
        await db.query(sql);
        await db.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [
          file,
          checksum,
        ]);
        await db.query('COMMIT');
        console.log(`Applied ${file}`);
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await db.query('SELECT pg_advisory_unlock(291118007)');
    db.release();
    await pool().end();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Migration failed');
  process.exitCode = 1;
});
