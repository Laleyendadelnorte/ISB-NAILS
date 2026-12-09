import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool, escapeIdentifier, escapeLiteral } from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

// SEC-07. Opt in with a PostgreSQL URL whose role may create schemas and roles (the CI service
// user). A private schema and a throwaway login role are created and removed afterwards.
const testUrl = process.env.TEST_DATABASE_URL;
const suite = testUrl ? describe : describe.skip;
const schema = 'isb_priv_' + randomUUID().replaceAll('-', '');
const appRole = 'isb_app_test_' + randomBytes(6).toString('hex');
let owner: Pool;
let app: Pool;

function inSchema(url: string, user?: { name: string; password: string }) {
  const target = new URL(url);
  if (user) {
    target.username = user.name;
    target.password = user.password;
  }
  target.searchParams.set('options', `-c search_path=${schema}`);
  return target.toString();
}
async function rejected(db: Pool, sql: string) {
  const error = await db.query(sql).then(
    () => null,
    (e: { code?: string }) => e,
  );
  expect(error, sql).not.toBeNull();
  return error?.code;
}

suite('PostgreSQL least privilege and append-only audit (SEC-07)', () => {
  beforeAll(async () => {
    const admin = new Pool({ connectionString: testUrl, max: 1 });
    await admin.query(`CREATE SCHEMA ${schema}`);
    await admin.end();
    owner = new Pool({ connectionString: inSchema(testUrl!), max: 2 });
    for (const migration of (await readdir(new URL('../../database/migrations/', import.meta.url)))
      .filter((f) => f.endsWith('.sql'))
      .sort())
      await owner.query(
        await readFile(new URL('../../database/migrations/' + migration, import.meta.url), 'utf8'),
      );
    const password = randomBytes(18).toString('base64url');
    await owner.query(
      `CREATE ROLE ${escapeIdentifier(appRole)} LOGIN PASSWORD ${escapeLiteral(password)} IN ROLE isb_app`,
    );
    app = new Pool({ connectionString: inSchema(testUrl!, { name: appRole, password }), max: 2 });
    await owner.query(
      "INSERT INTO markets(code,name,locale,currency,shipping_minor,tax_bps,contact_email) VALUES('do','DO','es-DO','DOP',250,1800,'demo@example.invalid')",
    );
  }, 30000);
  afterAll(async () => {
    await app?.end();
    if (owner) {
      await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await owner.query(`DROP OWNED BY ${escapeIdentifier(appRole)}`).catch(() => {});
      await owner.query(`DROP ROLE IF EXISTS ${escapeIdentifier(appRole)}`);
      await owner.end();
    }
  });

  it('gives the application group role no administrative attributes', async () => {
    const {
      rows: [role],
    } = await owner.query(
      "SELECT rolsuper,rolcreaterole,rolcreatedb,rolcanlogin,rolbypassrls,rolreplication FROM pg_roles WHERE rolname='isb_app'",
    );
    expect(role).toEqual({
      rolsuper: false,
      rolcreaterole: false,
      rolcreatedb: false,
      rolcanlogin: false,
      rolbypassrls: false,
      rolreplication: false,
    });
  });

  it('lets the application read and write ordinary rows', async () => {
    await app.query("INSERT INTO rate_limits(key,count,reset_at) VALUES('sec07',1,now())");
    await app.query("UPDATE rate_limits SET count=2 WHERE key='sec07'");
    expect((await app.query("SELECT count FROM rate_limits WHERE key='sec07'")).rows).toEqual([
      { count: 2 },
    ]);
    await app.query("DELETE FROM rate_limits WHERE key='sec07'");
  });

  it('lets the application append to and read the audit log, but never change it', async () => {
    await app.query(
      "INSERT INTO audit_logs(market,action,entity_type,entity_id) VALUES('do','sec07.check','test','1')",
    );
    expect((await app.query("SELECT action FROM audit_logs WHERE entity_id='1'")).rows).toEqual([
      { action: 'sec07.check' },
    ]);
    expect(await rejected(app, "UPDATE audit_logs SET action='forged'")).toBe('42501');
    expect(await rejected(app, 'DELETE FROM audit_logs')).toBe('42501');
    expect(await rejected(app, 'TRUNCATE audit_logs')).toBe('42501');
  });

  it('keeps the audit log append-only for the owner as well', async () => {
    await owner.query(
      "INSERT INTO audit_logs(market,action,entity_type,entity_id) VALUES('do','sec07.owner','test','2')",
    );
    expect(await rejected(owner, "UPDATE audit_logs SET action='forged'")).toBe('42501');
    expect(await rejected(owner, "DELETE FROM audit_logs WHERE entity_id='2'")).toBe('42501');
    expect(await rejected(owner, 'TRUNCATE audit_logs')).toBe('42501');
    expect((await owner.query('SELECT count(*)::int AS n FROM audit_logs')).rows).toEqual([
      { n: 2 },
    ]);
  });

  it('denies the application any schema change', async () => {
    expect(await rejected(app, 'CREATE TABLE intruder(id int)')).toBe('42501');
    expect(await rejected(app, 'DROP TABLE users')).toBe('42501');
    expect(await rejected(app, 'ALTER TABLE users ADD COLUMN intruder text')).toBe('42501');
    expect(await rejected(app, 'ALTER TABLE audit_logs DISABLE TRIGGER USER')).toBe('42501');
    expect(await rejected(app, 'CREATE ROLE intruder')).toBe('42501');
  });

  it('extends row privileges to tables created by later migrations', async () => {
    await owner.query('CREATE TABLE later_feature(id int PRIMARY KEY)');
    await app.query('INSERT INTO later_feature VALUES (1)');
    expect((await app.query('SELECT id FROM later_feature')).rows).toEqual([{ id: 1 }]);
  });
});
