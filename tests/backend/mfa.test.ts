import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { pool } from '../../src/lib/server/db';
import { handle } from '../../src/lib/server/handler';
import { hash, token, type Role } from '../../src/lib/server/security';
import { base32Decode, hotp, totpStep } from '../../src/lib/server/totp';

// SEC-05a. Staff sessions reach privileged functions only after a TOTP confirmation.
// Opt in with a PostgreSQL URL; a private schema is created and removed.
const testUrl = process.env.TEST_DATABASE_URL;
const suite = testUrl ? describe : describe.skip;
const schema = 'isb_mfa_' + randomUUID().replaceAll('-', '');
const origin = 'https://test.example.invalid';
let setup: Pool;
const saved = {
  db: process.env.DATABASE_URL,
  app: process.env.APP_URL,
  key: process.env.MFA_ENCRYPTION_KEY,
};

async function staff(role: Role = 'regional_admin') {
  const [user] = (
    await pool().query(
      "INSERT INTO users(name,email,password_hash,role,market) VALUES('Staff',$1,'x',$2,'do') RETURNING id",
      [`${randomUUID()}@example.invalid`, role],
    )
  ).rows;
  return user.id as string;
}
/** A password-authenticated session, as auth/login creates it. */
async function session(userId: string) {
  const raw = token();
  await pool().query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
    [hash(raw), userId],
  );
  return raw;
}
async function call(path: string, raw: string, body?: unknown) {
  const response = await handle(
    new Request(`${origin}/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        origin,
        cookie: `isb_session=${raw}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const rotated = /isb_session=([A-Za-z0-9_-]{43})/.exec(response.headers.get('set-cookie') || '');
  return { status: response.status, body: await response.json(), session: rotated?.[1] };
}
const code = (secret: string, drift = 0) => hotp(base32Decode(secret), totpStep() + drift);

suite('staff TOTP second factor (SEC-05a)', () => {
  beforeAll(async () => {
    setup = new Pool({ connectionString: testUrl });
    await setup.query(`CREATE SCHEMA ${schema}`);
    const url = new URL(testUrl!);
    url.searchParams.set('options', `-c search_path=${schema},public`);
    process.env.DATABASE_URL = url.toString();
    process.env.APP_URL = origin;
    process.env.MFA_ENCRYPTION_KEY = randomBytes(32).toString('hex');
    for (const migration of (await readdir(new URL('../../database/migrations/', import.meta.url)))
      .filter((f) => f.endsWith('.sql'))
      .sort())
      await pool().query(
        await readFile(new URL('../../database/migrations/' + migration, import.meta.url), 'utf8'),
      );
    await pool().query(
      "INSERT INTO markets(code,name,locale,currency,shipping_minor,tax_bps,contact_email) VALUES('do','DO','es-DO','DOP',250,1800,'demo@example.invalid')",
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
    for (const [name, value] of [
      ['DATABASE_URL', saved.db],
      ['APP_URL', saved.app],
      ['MFA_ENCRYPTION_KEY', saved.key],
    ] as const)
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  });

  it('blocks privileged functions until the session is confirmed, then rotates the session', async () => {
    const id = await staff();
    let raw = await session(id);
    expect((await call('admin/overview?market=do', raw)).status).toBe(403);
    const me = (await call('auth/me', raw)).body.user;
    expect(me).toMatchObject({ id, mfaPending: true, mfaEnrolled: false });
    expect((await call('auth/mfa/verify', raw, { code: '123456' })).status).toBe(409);
    const enrol = await call('auth/mfa/setup', raw, {});
    expect(enrol.status).toBe(200);
    expect(enrol.body.uri).toContain(`secret=${enrol.body.secret}`);
    const [stored] = (await pool().query('SELECT totp_secret FROM users WHERE id=$1', [id])).rows;
    expect(stored.totp_secret).not.toContain(enrol.body.secret);
    expect((await call('admin/overview?market=do', raw)).status).toBe(403);
    const wrong = code(enrol.body.secret) === '000000' ? '111111' : '000000';
    expect((await call('auth/mfa/enable', raw, { code: wrong })).status).toBe(401);
    const enabled = await call('auth/mfa/enable', raw, { code: code(enrol.body.secret) });
    expect(enabled.status).toBe(200);
    expect(enabled.session).toBeTruthy();
    expect(enabled.session).not.toBe(raw);
    expect((await call('auth/me', raw)).body.user).toBeNull();
    raw = enabled.session!;
    expect((await call('auth/me', raw)).body.user).toMatchObject({ mfaPending: false });
    expect((await call('admin/overview?market=do', raw)).status).toBe(200);
    expect((await call('auth/mfa/setup', raw, {})).status).toBe(409);
    const audit = await pool().query(
      "SELECT 1 FROM audit_logs WHERE action='mfa.enabled' AND entity_id=$1",
      [id],
    );
    expect(audit.rowCount).toBe(1);

    // A new sign-in starts unconfirmed again, and an accepted code cannot be replayed.
    const next = await session(id);
    expect((await call('admin/overview?market=do', next)).status).toBe(403);
    const replay = await call('auth/mfa/verify', next, { code: code(enrol.body.secret) });
    const fresh = await call('auth/mfa/verify', next, { code: code(enrol.body.secret, 1) });
    expect(replay.status === 401 || fresh.status === 401).toBe(true);
    const confirmed = replay.status === 200 ? replay : fresh;
    expect(confirmed.status).toBe(200);
    expect((await call('admin/overview?market=do', confirmed.session!)).status).toBe(200);
  });

  it('also gates staff checks that do not go through authorize()', async () => {
    const id = await staff('superadmin');
    const raw = await session(id);
    expect((await call('admin/users?market=do', raw)).status).toBe(403);
    const teacher = await session(await staff('instructor'));
    expect((await call('admin/courses?market=do', teacher)).status).toBe(403);
  });

  it('limits code guessing per account', async () => {
    const raw = await session(await staff());
    const { secret } = (await call('auth/mfa/setup', raw, {})).body;
    const wrong = (n: number) =>
      String((Number(code(secret)) + 500000 + n) % 1000000).padStart(6, '0');
    const statuses = [];
    for (let n = 0; n < 6; n++)
      statuses.push((await call('auth/mfa/enable', raw, { code: wrong(n) })).status);
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
    expect((await call('auth/mfa/enable', raw, { code: code(secret) })).status).toBe(429);
  });

  it('leaves customers alone and fails closed without an encryption key', async () => {
    const [customer] = (
      await pool().query(
        "INSERT INTO users(name,email,password_hash,role,market) VALUES('C',$1,'x','customer','do') RETURNING id",
        [`${randomUUID()}@example.invalid`],
      )
    ).rows;
    const raw = await session(customer.id);
    expect((await call('auth/me', raw)).body.user.mfaPending).toBeUndefined();
    expect((await call('auth/mfa/setup', raw, {})).status).toBe(403);
    const key = process.env.MFA_ENCRYPTION_KEY;
    delete process.env.MFA_ENCRYPTION_KEY;
    try {
      const pending = await session(await staff());
      expect((await call('auth/mfa/setup', pending, {})).status).toBe(503);
      expect((await call('admin/overview?market=do', pending)).status).toBe(403);
    } finally {
      process.env.MFA_ENCRYPTION_KEY = key;
    }
  });
});
