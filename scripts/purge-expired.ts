/** Deletes expired rate-limit windows, sessions and remembered sign-in devices. Safe to schedule. */
import { loadEnvironment } from '../database/env';
import { pool } from '../src/lib/server/db';
import { purgeExpiredRateLimits } from '../src/lib/server/security';
loadEnvironment();
async function main() {
  const batch = 5000;
  let rateLimits = 0,
    removed = 0;
  do {
    removed = await purgeExpiredRateLimits(pool(), batch);
    rateLimits += removed;
  } while (removed === batch);
  const sessions = await pool().query('DELETE FROM sessions WHERE expires_at<now()');
  const devices = await pool().query('DELETE FROM login_devices WHERE expires_at<now()');
  console.log(
    JSON.stringify({ rateLimits, sessions: sessions.rowCount, devices: devices.rowCount }),
  );
}
main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'Purge failed');
    process.exitCode = 1;
  })
  .finally(() => pool().end());
