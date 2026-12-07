import { pool, rows, type Db } from './db';
import { cookie, cookies, type Context } from './context';
import { ApiError } from './errors';
import {
  hash,
  token,
  rateLimit,
  rateLimitReached,
  recordAttempt,
  clearRateLimit,
  tooManyAttempts,
} from './security';
import { addressBucket, clientAddress } from './client-address';

export const loginLimits = { failuresPerCounter: 10, attemptsPerAddress: 50, windowSeconds: 900 };
const deviceCookie = 'isb_device';
const deviceDays = 180;

/**
 * Limit shared by every request from one client address. Applied only when the address can be
 * established through a trusted proxy (see client-address.ts); without one there is no reliable
 * address and the per-account and per-owner limits remain the only controls.
 */
export async function limitByAddress(ctx: Context, scope: string, limit: number, seconds: number) {
  const address = clientAddress(ctx.request);
  if (address)
    await rateLimit(pool(), `${scope}-ip:` + hash(addressBucket(address)), limit, seconds);
}

function deviceToken(ctx: Context): string | null {
  const raw = cookies(ctx.request)[deviceCookie];
  return raw && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : null;
}

async function knownDevice(raw: string | null, email: string): Promise<string | null> {
  if (!raw) return null;
  const [device] = await rows<{ token_hash: string }>(
    pool(),
    'SELECT d.token_hash FROM login_devices d JOIN users u ON u.id=d.user_id WHERE d.token_hash=$1 AND u.email=$2 AND d.expires_at>now()',
    [hash(raw), email],
  );
  return device?.token_hash ?? null;
}

/**
 * Failed sign-ins are counted per account, except on a browser that has already signed in to
 * that account, which keeps its own counter (OWASP "device cookies"). Anyone can exhaust the
 * account counter, but not the counter of a device the account holder already uses. Successful
 * sign-ins are never counted.
 */
export async function beginLogin(ctx: Context, email: string) {
  await limitByAddress(ctx, 'login', loginLimits.attemptsPerAddress, loginLimits.windowSeconds);
  const raw = deviceToken(ctx);
  const device = await knownDevice(raw, email);
  const key = device ? 'login-device:' + device : 'login:' + hash(email);
  if (await rateLimitReached(pool(), key, loginLimits.failuresPerCounter))
    throw new ApiError(429, tooManyAttempts);
  return {
    async failed() {
      await recordAttempt(pool(), key, loginLimits.windowSeconds);
    },
    async succeeded(db: Db, userId: string) {
      await clearRateLimit(db, key);
      if (device && raw) {
        await db.query(
          "UPDATE login_devices SET expires_at=now()+$2*interval '1 day' WHERE token_hash=$1",
          [device, deviceDays],
        );
        ctx.cookies.push(cookie(deviceCookie, raw, deviceDays * 86400));
        return;
      }
      const fresh = token();
      await db.query('DELETE FROM login_devices WHERE user_id=$1 AND expires_at<now()', [userId]);
      await db.query(
        "INSERT INTO login_devices(token_hash,user_id,expires_at) VALUES($1,$2,now()+$3*interval '1 day')",
        [hash(fresh), userId, deviceDays],
      );
      ctx.cookies.push(cookie(deviceCookie, fresh, deviceDays * 86400));
    },
  };
}
