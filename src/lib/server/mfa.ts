import { z } from 'zod';
import { pool, rows, transaction, audit, type Db } from './db';
import { ApiError, assert } from './errors';
import { cookie, cookies, type Context } from './context';
import { hash, token, rateLimit, isStaff, type User } from './security';
import {
  base32Encode,
  mfaKey,
  newTotpSecret,
  openSecret,
  otpauthUri,
  sealSecret,
  verifyTotp,
} from './totp';

/**
 * Second factor for staff sessions (SEC-05a). A password sign-in opens a session that can only
 * reach these endpoints and the storefront session info; privileged functions require the session
 * to be confirmed with a TOTP code (see requireUser in security.ts).
 */
const code = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Introduce los 6 dígitos.'),
});

function key(): Buffer {
  const value = mfaKey();
  if (!value) throw new ApiError(503, 'La verificación en dos pasos no está configurada.');
  return value;
}
function staffSession(ctx: Context): { user: User; session: string } {
  const user = ctx.user;
  const session = cookies(ctx.request).isb_session;
  assert(user && session, 401, 'Inicia sesión para continuar.');
  assert(isStaff(user.role), 403, 'La verificación en dos pasos es para cuentas de personal.');
  return { user, session };
}
/** Marks the session as confirmed and replaces its token, so a token seen before is not elevated. */
async function confirmSession(ctx: Context, db: Db, session: string) {
  const fresh = token();
  const updated = await db.query(
    'UPDATE sessions SET token_hash=$2, mfa_verified_at=now() WHERE token_hash=$1 AND expires_at>now() RETURNING expires_at',
    [hash(session), hash(fresh)],
  );
  assert(updated.rowCount, 401, 'La sesión ha caducado. Inicia sesión de nuevo.');
  const seconds = Math.max(
    0,
    Math.floor((new Date(updated.rows[0].expires_at).getTime() - Date.now()) / 1000),
  );
  ctx.cookies.push(cookie('isb_session', fresh, seconds));
}
async function totpState(userId: string) {
  const [state] = await rows<{
    totp_secret: string | null;
    totp_enabled_at: Date | null;
    totp_last_step: string | null;
  }>(pool(), 'SELECT totp_secret,totp_enabled_at,totp_last_step FROM users WHERE id=$1', [userId]);
  return state;
}

/** Starts (or restarts) enrolment for a staff account that has no active second factor. */
export async function setupMfa(ctx: Context) {
  const { user } = staffSession(ctx);
  const sealKey = key();
  await rateLimit(pool(), 'mfa-setup:' + user.id, 10, 3600);
  const secret = newTotpSecret();
  const updated = await pool().query(
    'UPDATE users SET totp_secret=$2, totp_last_step=NULL WHERE id=$1 AND totp_enabled_at IS NULL',
    [user.id, sealSecret(secret, sealKey)],
  );
  assert(updated.rowCount, 409, 'La verificación en dos pasos ya está activa en esta cuenta.');
  return { secret: base32Encode(secret), uri: otpauthUri(secret, user.email) };
}

/** Confirms enrolment with a first code; the current session becomes verified. */
export async function enableMfa(ctx: Context, body: unknown) {
  return checkCode(ctx, body, 'enable');
}
/** Confirms the current session of an enrolled staff account. */
export async function verifyMfa(ctx: Context, body: unknown) {
  return checkCode(ctx, body, 'verify');
}

async function checkCode(ctx: Context, body: unknown, mode: 'enable' | 'verify') {
  const { user, session } = staffSession(ctx);
  const input = code.parse(body);
  const sealKey = key();
  await rateLimit(pool(), 'mfa:' + user.id, 5, 900);
  const state = await totpState(user.id);
  if (mode === 'enable') {
    assert(!state?.totp_enabled_at, 409, 'La verificación en dos pasos ya está activa.');
    assert(state?.totp_secret, 409, 'Genera primero el código de configuración.');
  } else
    assert(state?.totp_enabled_at && state.totp_secret, 409, 'Configura primero la verificación.');
  const step = verifyTotp(openSecret(state!.totp_secret!, sealKey), input.code, {
    lastStep: state!.totp_last_step === null ? null : Number(state!.totp_last_step),
  });
  assert(step !== null, 401, 'Código incorrecto o ya utilizado.');
  return transaction(async (db) => {
    // Only one request can consume a step: a concurrent replay finds the step already recorded.
    const consumed = await db.query(
      `UPDATE users SET totp_last_step=$2${mode === 'enable' ? ', totp_enabled_at=now()' : ''}
       WHERE id=$1 AND (totp_last_step IS NULL OR totp_last_step<$2) RETURNING id`,
      [user.id, step],
    );
    assert(consumed.rowCount, 401, 'Código incorrecto o ya utilizado.');
    await confirmSession(ctx, db, session);
    await db.query('DELETE FROM rate_limits WHERE key=$1', ['mfa:' + user.id]);
    if (mode === 'enable') await audit(db, user.id, user.market, 'mfa.enabled', 'user', user.id);
    return { user: { ...user, mfaPending: false, mfaEnrolled: true } };
  });
}
