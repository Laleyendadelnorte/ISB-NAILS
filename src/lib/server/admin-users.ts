import { z } from 'zod';
import { pool, rows, transaction, audit } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { requireUser } from './security';
import { uuid, marketSchema } from './validation';
const roleSchema = z.enum([
  'customer',
  'distributor',
  'regional_admin',
  'superadmin',
  'academy_manager',
  'warehouse',
  'catalog_manager',
  'order_manager',
  'instructor',
  'sales_support',
]);
function superadmin(ctx: Context) {
  const actor = requireUser(ctx.user);
  assert(actor.role === 'superadmin', 403, 'La gestión de roles requiere superadministración.');
  return actor;
}
const userColumns = 'id,name,email,role,market,active,created_at AS "createdAt"';
export async function users(ctx: Context, market: string) {
  superadmin(ctx);
  marketSchema.parse(market);
  return {
    items: await rows(
      pool(),
      `SELECT ${userColumns} FROM users WHERE market=$1 ORDER BY created_at DESC LIMIT 200`,
      [market],
    ),
  };
}
export async function patchUser(ctx: Context, id: string, body: unknown) {
  const actor = superadmin(ctx);
  uuid.parse(id);
  const input = z.object({ role: roleSchema, market: marketSchema }).parse(body);
  assert(
    id !== actor.id || input.role === 'superadmin',
    409,
    'No puedes quitar tu propio rol de superadministración.',
  );
  return transaction(async (db) => {
    const [existing] = await rows(db, 'SELECT role,market FROM users WHERE id=$1 FOR UPDATE', [id]);
    assert(existing, 404, 'Cuenta no encontrada.');
    const [user] = await rows(
      db,
      `UPDATE users SET role=$2,market=$3 WHERE id=$1 RETURNING ${userColumns}`,
      [id, input.role, input.market],
    );
    const revoked = await rows(
      db,
      "UPDATE courses SET instructor_id=NULL WHERE instructor_id=$1 AND ($2<>'instructor' OR market<>$3) RETURNING id",
      [id, input.role, input.market],
    );
    await audit(db, actor.id, input.market, 'user.role_updated', 'user', id, {
      before: existing,
      after: input,
      revokedCourseIds: revoked.map((c) => c.id),
    });
    return { user };
  });
}
