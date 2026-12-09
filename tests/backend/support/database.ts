import { beforeAll, afterAll, describe } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { pool } from '../../../src/lib/server/db';

export const testOrigin = 'https://test.example.invalid';
/** describe() when TEST_DATABASE_URL is set, describe.skip otherwise. */
export const databaseSuite = process.env.TEST_DATABASE_URL ? describe : describe.skip;

/**
 * Runs every migration in a private random schema for the current test file and removes it
 * afterwards. No shared table is touched. Call inside a databaseSuite block.
 */
export function useTestSchema() {
  const schema = 'isb_test_' + randomUUID().replaceAll('-', '');
  const previous = { db: process.env.DATABASE_URL, origin: process.env.APP_URL };
  let setup: Pool | undefined;
  beforeAll(async () => {
    setup = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await setup.query(`CREATE SCHEMA ${schema}`);
    const url = new URL(process.env.TEST_DATABASE_URL!);
    url.searchParams.set('options', `-c search_path=${schema},public`);
    process.env.DATABASE_URL = url.toString();
    process.env.APP_URL = testOrigin;
    const directory = new URL('../../../database/migrations/', import.meta.url);
    for (const file of (await readdir(directory)).filter((f) => f.endsWith('.sql')).sort())
      await pool().query(await readFile(new URL(file, directory), 'utf8'));
    await pool().query(
      "INSERT INTO markets(code,name,locale,currency,shipping_minor,tax_bps,contact_email) VALUES('do','DO','es-DO','DOP',250,1800,'demo@example.invalid'),('us','US','en-US','USD',700,0,'demo@example.invalid'),('ve','VE','es-VE','VES',100,0,'demo@example.invalid')",
    );
  }, 30000);
  afterAll(async () => {
    const globals = globalThis as unknown as { isbPool?: Pool };
    if (globals.isbPool) await globals.isbPool.end();
    delete globals.isbPool;
    if (setup) {
      await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await setup.end();
    }
    for (const [key, value] of [
      ['DATABASE_URL', previous.db],
      ['APP_URL', previous.origin],
    ] as const)
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });
}
