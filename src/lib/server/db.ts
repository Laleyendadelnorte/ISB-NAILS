import { Pool, type PoolClient, type QueryResultRow } from 'pg';

const globalDb = globalThis as unknown as { isbPool?: Pool };
export function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  return (globalDb.isbPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    idleTimeoutMillis: 30000,
  }));
}
export type Db = Pick<PoolClient, 'query'>;
export async function rows<T extends QueryResultRow = QueryResultRow>(
  db: Db,
  sql: string,
  values: unknown[] = [],
): Promise<T[]> {
  return (await db.query<T>(sql, values)).rows;
}
export async function transaction<T>(action: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool().connect();
  try {
    await db.query('BEGIN');
    const result = await action(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
export async function event(db: Db, market: string, type: string, payload: unknown) {
  await db.query('INSERT INTO outbox_events(market,type,payload) VALUES($1,$2,$3)', [
    market,
    type,
    JSON.stringify(payload),
  ]);
}
export async function audit(
  db: Db,
  actorId: string,
  market: string,
  action: string,
  entityType: string,
  entityId: string,
  changes: unknown = {},
) {
  await db.query(
    'INSERT INTO audit_logs(actor_id,market,action,entity_type,entity_id,changes) VALUES($1,$2,$3,$4,$5,$6)',
    [actorId, market, action, entityType, entityId, JSON.stringify(changes)],
  );
}
