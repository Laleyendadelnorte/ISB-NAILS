import { it, expect, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, rows } from '../../src/lib/server/db';
import { context } from '../../src/lib/server/context';
import { login } from '../../src/lib/server/auth';
import { handle } from '../../src/lib/server/handler';
import { hashPassword } from '../../src/lib/server/security';
import { databaseSuite, useTestSchema, testOrigin } from './support/database';

// Synthetic credentials generated for this test run only.
const password = 'Synthetic-' + randomUUID();
type Options = { cookie?: string; xff?: string; body?: unknown };
function request(path: string, options: Options = {}) {
  const headers: Record<string, string> = {
    origin: testOrigin,
    'content-type': 'application/json',
  };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.xff) headers['x-forwarded-for'] = options.xff;
  return new Request(testOrigin + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(options.body ?? {}),
  });
}
async function attempt(email: string, secret: string, options: Options = {}) {
  const ctx = await context(request('/api/auth/login', options));
  try {
    await login(ctx, { email, password: secret });
    return { status: 200, cookies: ctx.cookies };
  } catch (error) {
    return { status: (error as { status?: number }).status ?? 500, cookies: ctx.cookies };
  }
}
const deviceCookie = (cookies: string[]) =>
  cookies.find((c) => c.startsWith('isb_device='))?.split(';')[0];
async function account() {
  const email = randomUUID() + '@example.invalid';
  await pool().query(
    "INSERT INTO users(name,email,password_hash,role,market) VALUES('Test account',$1,$2,'customer','do')",
    [email, await hashPassword(password)],
  );
  return email;
}
const previousHops = process.env.TRUSTED_PROXY_HOPS;
afterEach(() => {
  if (previousHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
  else process.env.TRUSTED_PROXY_HOPS = previousHops;
});

databaseSuite('sign-in and mutation abuse limits', () => {
  useTestSchema();

  it('does not let third-party failures lock the account holder out of a known device', async () => {
    const email = await account();
    const first = await attempt(email, password);
    expect(first.status).toBe(200);
    const device = deviceCookie(first.cookies);
    for (let i = 0; i < 10; i++) expect((await attempt(email, 'wrong-' + i)).status).toBe(401);
    // The untrusted counter is exhausted, including for a correct password from a new device.
    expect((await attempt(email, 'wrong-again')).status).toBe(429);
    expect((await attempt(email, password)).status).toBe(429);
    // The browser that already signed in keeps its own counter.
    expect((await attempt(email, password, { cookie: device })).status).toBe(200);
  });

  it('never counts successful sign-ins against the limit', async () => {
    const email = await account();
    const device = deviceCookie((await attempt(email, password)).cookies);
    for (let i = 0; i < 12; i++)
      expect((await attempt(email, password, { cookie: device })).status).toBe(200);
  });

  it('limits one trusted client address spraying guesses across accounts', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    // The left-most entry is chosen by the client and must not create a new counter.
    for (let i = 0; i < 50; i++)
      expect(
        (
          await attempt(randomUUID() + '@example.invalid', 'guess', {
            xff: `198.51.100.${i}, 203.0.113.7`,
          })
        ).status,
      ).toBe(401);
    expect(
      (await attempt(randomUUID() + '@example.invalid', 'guess', { xff: '203.0.113.7' })).status,
    ).toBe(429);
    expect(
      (await attempt(randomUUID() + '@example.invalid', 'guess', { xff: '203.0.113.8' })).status,
    ).toBe(401);
  });

  it('does not store a counter per freshly issued anonymous cookie', async () => {
    const count = async () =>
      (
        await rows<{ n: number }>(
          pool(),
          "SELECT COUNT(*)::int n FROM rate_limits WHERE key LIKE 'mutation:%'",
        )
      )[0].n;
    const before = await count();
    for (let i = 0; i < 20; i++) await handle(request('/api/newsletter'));
    expect(await count()).toBe(before);
  });

  it('applies a per-address mutation limit behind a trusted proxy', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    const xff = '192.0.2.44';
    expect((await handle(request('/api/newsletter', { xff }))).status).toBe(400);
    await pool().query(
      "UPDATE rate_limits SET count=600 WHERE key LIKE 'mutation-ip:%' AND reset_at>now()",
    );
    expect((await handle(request('/api/newsletter', { xff }))).status).toBe(429);
    expect((await handle(request('/api/newsletter', { xff: '192.0.2.45' }))).status).toBe(400);
  });
});
