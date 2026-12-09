import { pool, rows } from './db';
import { hash, token, isStaff, type User } from './security';
export type Context = {
  request: Request;
  url: URL;
  user: User | null;
  ownerKey: string;
  anonymousKey: string;
  cookies: string[];
};
export function cookies(request: Request): Record<string, string> {
  return Object.fromEntries(
    (request.headers.get('cookie') || '')
      .split(';')
      .map((v) => v.trim().split('='))
      .filter((v) => v.length === 2),
  );
}
export function cookie(name: string, value: string, maxAge: number) {
  const secure =
    process.env.SESSION_SECURE === 'true' ||
    (process.env.SESSION_SECURE !== 'false' && process.env.APP_URL?.startsWith('https://'));
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
export async function context(request: Request): Promise<Context> {
  const incoming = cookies(request);
  const outgoing: string[] = [];
  let anon = incoming.isb_cart;
  if (!anon || !/^[A-Za-z0-9_-]{43}$/.test(anon)) {
    anon = token();
    outgoing.push(cookie('isb_cart', anon, 60 * 60 * 24 * 180));
  }
  let user: User | null = null;
  const session = incoming.isb_session;
  if (session && /^[A-Za-z0-9_-]{43}$/.test(session)) {
    const [found] = await rows<User & { verified: boolean }>(
      pool(),
      `SELECT u.id,u.name,u.email,u.role,u.market,s.mfa_verified_at IS NOT NULL AS verified,u.totp_enabled_at IS NOT NULL AS "mfaEnrolled" FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=true`,
      [hash(session)],
    );
    if (found) {
      const { verified, mfaEnrolled, ...base } = found;
      user = isStaff(base.role) ? { ...base, mfaPending: !verified, mfaEnrolled } : base;
    }
  }
  const anonymousKey = 'a:' + hash(anon);
  return {
    request,
    url: new URL(request.url),
    user,
    anonymousKey,
    ownerKey: user ? 'u:' + user.id : anonymousKey,
    cookies: outgoing,
  };
}
