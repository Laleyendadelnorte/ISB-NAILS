/**
 * Removes the second factor of a staff account that lost its authenticator (SEC-05a), signs it out
 * everywhere and records the reset in the audit log. Run by an operator with database access:
 *   npm run mfa:reset -- persona@example.com
 * The account enrols again from the panel on its next sign-in.
 */
import { loadEnvironment } from '../database/env';
import { pool, transaction, rows } from '../src/lib/server/db';
loadEnvironment();
async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Usage: npm run mfa:reset -- <email>');
  const result = await transaction(async (db) => {
    const [user] = await rows<{ id: string; market: string }>(
      db,
      'UPDATE users SET totp_secret=NULL, totp_enabled_at=NULL, totp_last_step=NULL WHERE email=$1 RETURNING id,market',
      [email],
    );
    if (!user) throw new Error('No account with that email');
    const sessions = await db.query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
    await db.query(
      "INSERT INTO audit_logs(actor_id,market,action,entity_type,entity_id) VALUES(NULL,$1,'mfa.reset','user',$2)",
      [user.market, user.id],
    );
    return { reset: true, sessionsRevoked: sessions.rowCount };
  });
  console.log(JSON.stringify(result));
}
main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'Reset failed');
    process.exitCode = 1;
  })
  .finally(() => pool().end());
