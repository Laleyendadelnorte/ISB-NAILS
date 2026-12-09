/**
 * Creates or updates the login role the application uses (SEC-07). Run by an administrator after
 * `npm run db:migrate`, with MIGRATION_DATABASE_URL pointing at the owner/administrator and
 * DATABASE_URL at the application role to provision. The role gets row privileges only, through
 * membership in isb_app. No credentials are printed.
 */
import { Client, escapeIdentifier, escapeLiteral } from 'pg';
import { loadEnvironment } from '../database/env';
loadEnvironment();
async function main() {
  const adminUrl = process.env.MIGRATION_DATABASE_URL;
  const appUrl = process.env.DATABASE_URL;
  if (!adminUrl || !appUrl) throw new Error('MIGRATION_DATABASE_URL and DATABASE_URL are required');
  const target = new URL(appUrl);
  const role = decodeURIComponent(target.username);
  const password = decodeURIComponent(target.password);
  if (!role || password.length < 16)
    throw new Error(
      'DATABASE_URL must name the application role with a password of 16+ characters',
    );
  if (role === decodeURIComponent(new URL(adminUrl).username))
    throw new Error('The application role must differ from the migration role');
  const db = new Client({ connectionString: adminUrl });
  await db.connect();
  try {
    const group = await db.query("SELECT 1 FROM pg_roles WHERE rolname='isb_app'");
    if (!group.rowCount) throw new Error('Role isb_app is missing; run npm run db:migrate first');
    const id = escapeIdentifier(role);
    const attributes = `LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD ${escapeLiteral(password)}`;
    const exists = await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role]);
    await db.query(
      exists.rowCount ? `ALTER ROLE ${id} ${attributes}` : `CREATE ROLE ${id} ${attributes}`,
    );
    await db.query(`GRANT isb_app TO ${id}`);
    const database = (await db.query('SELECT current_database() AS name')).rows[0].name;
    await db.query(`GRANT CONNECT ON DATABASE ${escapeIdentifier(database)} TO ${id}`);
    console.log(JSON.stringify({ role, created: !exists.rowCount, memberOf: 'isb_app' }));
  } finally {
    await db.end();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Provisioning failed');
  process.exitCode = 1;
});
