import { z } from 'zod';
import { pool, rows, transaction, event, type Db } from './db';
import { assert } from './errors';
import { hashPassword, verifyPassword, hash, token, rateLimit, type User } from './security';
import { cookie, cookies, type Context } from './context';
import { beginLogin, limitByAddress } from './abuse-limits';
import { email, marketSchema, name } from './validation';

async function mergeAnonymous(db: Db, ctx: Context, userId: string) {
  const owner = 'u:' + userId;
  const carts = await rows(db, 'SELECT id,market FROM carts WHERE owner_key=$1 FOR UPDATE', [
    ctx.anonymousKey,
  ]);
  for (const cart of carts) {
    const [target] = await rows(
      db,
      'INSERT INTO carts(owner_key,market) VALUES($1,$2) ON CONFLICT(owner_key,market) DO UPDATE SET updated_at=now() RETURNING id',
      [owner, cart.market],
    );
    await db.query(
      `INSERT INTO cart_items(cart_id,variant_id,quantity) SELECT $1,variant_id,quantity FROM cart_items WHERE cart_id=$2
   ON CONFLICT(cart_id,variant_id) DO UPDATE SET quantity=LEAST(99,cart_items.quantity+EXCLUDED.quantity)`,
      [target.id, cart.id],
    );
    await db.query('DELETE FROM carts WHERE id=$1', [cart.id]);
  }
  await db.query(
    'INSERT INTO favorites(owner_key,market,product_id) SELECT $1,market,product_id FROM favorites WHERE owner_key=$2 ON CONFLICT DO NOTHING',
    [owner, ctx.anonymousKey],
  );
  await db.query('DELETE FROM favorites WHERE owner_key=$1', [ctx.anonymousKey]);
}
async function session(db: Db, ctx: Context, user: User) {
  const raw = token();
  const old = cookies(ctx.request).isb_session;
  if (old) await db.query('DELETE FROM sessions WHERE token_hash=$1', [hash(old)]);
  await db.query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [hash(raw), user.id],
  );
  await mergeAnonymous(db, ctx, user.id);
  ctx.cookies.push(cookie('isb_session', raw, 60 * 60 * 24 * 7));
  return { user };
}
export async function register(ctx: Context, body: unknown) {
  const input = z
    .object({ name, email, password: z.string().min(10).max(128), market: marketSchema })
    .parse(body);
  await limitByAddress(ctx, 'register', 20, 3600);
  await rateLimit(pool(), 'register:' + hash(input.email), 5, 3600);
  const passwordHash = await hashPassword(input.password);
  return transaction(async (db) => {
    const [exists] = await rows(db, 'SELECT id FROM users WHERE email=$1', [input.email]);
    assert(!exists, 409, 'Ya existe una cuenta con este correo.');
    const [user] = await rows<User>(
      db,
      'INSERT INTO users(name,email,password_hash,market) VALUES($1,$2,$3,$4) RETURNING id,name,email,role,market',
      [input.name, input.email, passwordHash, input.market],
    );
    await event(db, input.market, 'customer.registered', { userId: user.id });
    return session(db, ctx, user);
  });
}
export async function login(ctx: Context, body: unknown) {
  const input = z.object({ email, password: z.string().min(1).max(128) }).parse(body);
  const attempt = await beginLogin(ctx, input.email);
  const [record] = await rows(
    pool(),
    'SELECT id,name,email,role,market,password_hash,active FROM users WHERE email=$1',
    [input.email],
  );
  // Perform scrypt even when the account does not exist to reduce account enumeration through timing.
  const stored =
    record?.password_hash || 'scrypt:00000000000000000000000000000000:' + '0'.repeat(128);
  const valid = await verifyPassword(input.password, stored);
  if (!record?.active || !valid) await attempt.failed();
  assert(record?.active && valid, 401, 'Correo o contraseña incorrectos.');
  const user: User = {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    market: record.market,
  };
  return transaction(async (db) => {
    const result = await session(db, ctx, user);
    await attempt.succeeded(db, user.id);
    return result;
  });
}
export async function logout(ctx: Context) {
  const current = cookies(ctx.request).isb_session;
  if (current) await pool().query('DELETE FROM sessions WHERE token_hash=$1', [hash(current)]);
  ctx.cookies.push(cookie('isb_session', '', 0));
  return { ok: true };
}
