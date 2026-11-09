import { z } from 'zod';
import { pool, rows, transaction, audit } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { authorize, requireUser } from './security';
import { marketFrom, marketSchema, money, email, uuid } from './validation';
import { markets, products } from './catalog';
import { orderById, changeOrderStatus } from './commerce';
import { courses, enrollment } from './academy';
import { applicationSelect, reviewApplication } from './distributors';
import { createProduct, patchProduct, adjustInventory, inventory } from './admin-catalog';
import { createCourse, assignEnrollment, patchCourse } from './admin-academy';
import { courseContent, addModule, addLesson, patchLesson, instructors } from './curriculum';
import { users, patchUser } from './admin-users';
import { createVariant, patchVariant } from './variants';
export async function overview(ctx: Context, market: string) {
  const actor = authorize(ctx.user, 'overview', market);
  const [metrics] = await rows(
    pool(),
    `SELECT
  (SELECT COUNT(*)::int FROM orders WHERE market=$1) orders,
  (SELECT COALESCE(SUM(total_minor),0)::bigint::text FROM orders WHERE market=$1 AND status<>'cancelled') revenue,
  (SELECT COUNT(*)::int FROM users WHERE market=$1 AND role IN ('customer','distributor')) customers,
  (SELECT COUNT(*)::int FROM products WHERE market=$1 AND active) products,
  (SELECT COUNT(*)::int FROM variants v JOIN products p ON p.id=v.product_id WHERE p.market=$1 AND v.stock<=5 AND v.active AND p.active) AS "lowStock",
  (SELECT COUNT(*)::int FROM distributor_accounts WHERE market=$1 AND active) distributors,
  (SELECT COUNT(*)::int FROM enrollments WHERE market=$1) enrollments`,
    [market],
  );
  const allMarkets = await markets();
  const activity = await rows(
    pool(),
    'SELECT id,action,entity_type AS "entityType",entity_id AS "entityId",created_at AS "createdAt" FROM audit_logs WHERE market=$1 ORDER BY created_at DESC LIMIT 10',
    [market],
  );
  const recent = await rows(
    pool(),
    'SELECT id FROM orders WHERE market=$1 ORDER BY created_at DESC LIMIT 8',
    [market],
  );
  const { revenue, ...counts } = metrics;
  return {
    metrics: {
      ...counts,
      revenueMinor: Number(revenue),
      currency: allMarkets.find((m) => m.code === market)?.currency,
    },
    market,
    markets:
      actor.role === 'superadmin' ? allMarkets : allMarkets.filter((m) => m.code === actor.market),
    activity,
    recentOrders: await Promise.all(recent.map((o) => orderById(pool(), o.id))),
  };
}
async function settings(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      shippingMinor: money,
      taxBps: z.number().int().min(0).max(10000),
      contactEmail: email,
    })
    .parse(body);
  const actor = authorize(ctx.user, 'settings', input.market);
  return transaction(async (db) => {
    await db.query(
      'UPDATE markets SET shipping_minor=$2,tax_bps=$3,contact_email=$4 WHERE code=$1',
      [input.market, input.shippingMinor, input.taxBps, input.contactEmail],
    );
    await audit(
      db,
      actor.id,
      input.market,
      'market.settings_updated',
      'market',
      input.market,
      input,
    );
    return { market: (await markets(db)).find((m) => m.code === input.market) };
  });
}
export async function adminRoute(ctx: Context, path: string[], body: unknown) {
  assert(path.length <= 3, 404, 'Ruta administrativa no encontrada.');
  const method = ctx.request.method;
  const section = path[1];
  const id = path[2];
  requireUser(ctx.user);
  if (method === 'GET') {
    const market = marketFrom(ctx.url);
    if (section === 'users' && !id) return users(ctx, market);
    if (section === 'overview' && !id) return overview(ctx, market);
    if (section === 'products' && !id) {
      authorize(ctx.user, 'catalog', market);
      return { items: await products(market, { includeInactive: true, includeWholesale: true }) };
    }
    if (section === 'inventory-products' && !id) {
      authorize(ctx.user, 'inventory', market);
      return { items: await products(market, { includeInactive: true }) };
    }
    if (section === 'inventory' && !id) {
      authorize(ctx.user, 'inventory', market);
      return inventory(market);
    }
    if (section === 'orders' && !id) {
      authorize(ctx.user, 'orders', market);
      const found = await rows(
        pool(),
        'SELECT id FROM orders WHERE market=$1 ORDER BY created_at DESC LIMIT 200',
        [market],
      );
      return { items: await Promise.all(found.map((o) => orderById(pool(), o.id))) };
    }
    if (section === 'distributors' && !id) {
      authorize(ctx.user, 'distributors', market);
      return {
        items: await rows(
          pool(),
          applicationSelect + ' WHERE market=$1 ORDER BY created_at DESC LIMIT 200',
          [market],
        ),
      };
    }
    if (section === 'courses' && !id) {
      const actor = requireUser(ctx.user);
      if (actor.role === 'instructor')
        assert(actor.market === market, 403, 'No tienes acceso a este mercado.');
      else authorize(actor, 'academy', market);
      return {
        items: await courses(market, undefined, pool(), {
          includeInactive: true,
          instructorId: actor.role === 'instructor' ? actor.id : undefined,
        }),
      };
    }
    if (section === 'course-content' && !id)
      return courseContent(ctx, market, ctx.url.searchParams.get('courseId') || '');
    if (section === 'instructors' && !id) return instructors(ctx, market);
    if (section === 'enrollments' && !id) {
      authorize(ctx.user, 'academy', market);
      const found = await rows(
        pool(),
        'SELECT id FROM enrollments WHERE market=$1 ORDER BY created_at DESC LIMIT 200',
        [market],
      );
      return { items: await Promise.all(found.map((e) => enrollment(pool(), e.id))) };
    }
    if (section === 'events' && !id) {
      authorize(ctx.user, 'events', market);
      return {
        items: await rows(
          pool(),
          'SELECT id,market,type,payload,status,attempts,available_at AS "availableAt",delivered_at AS "deliveredAt",last_error AS "lastError",created_at AS "createdAt" FROM outbox_events WHERE market=$1 ORDER BY created_at DESC LIMIT 200',
          [market],
        ),
      };
    }
    if (section === 'audit' && !id) {
      authorize(ctx.user, 'audit', market);
      return {
        items: await rows(
          pool(),
          'SELECT a.id,a.market,a.action,a.entity_type AS "entityType",a.entity_id AS "entityId",a.changes,a.created_at AS "createdAt",a.actor_id AS "actorId",u.name AS "actorName" FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE a.market=$1 ORDER BY a.created_at DESC LIMIT 200',
          [market],
        ),
      };
    }
    if (section === 'settings' && !id) {
      authorize(ctx.user, 'settings', market);
      return { market: (await markets()).find((m) => m.code === market) };
    }
  }
  if (method === 'POST') {
    if (section === 'variants' && !id) return createVariant(ctx, body);
    if (section === 'course-modules' && !id) return addModule(ctx, body);
    if (section === 'lessons' && !id) return addLesson(ctx, body);
    if (section === 'products' && !id) return createProduct(ctx, body);
    if (section === 'inventory' && !id) return adjustInventory(ctx, body);
    if (section === 'courses' && !id) return createCourse(ctx, body);
    if (section === 'enrollments' && !id) return assignEnrollment(ctx, body);
  }
  if (method === 'PATCH') {
    if (section === 'variants' && id) return patchVariant(ctx, id, body);
    if (section === 'users' && id) return patchUser(ctx, id, body);
    if (section === 'lessons' && id) return patchLesson(ctx, id, body);
    if (section === 'courses' && id) return patchCourse(ctx, id, body);
    if (section === 'products' && id) return patchProduct(ctx, id, body);
    if (section === 'orders' && id) {
      uuid.parse(id);
      return changeOrderStatus(
        ctx,
        id,
        z
          .object({ status: z.enum(['paid', 'processing', 'shipped', 'delivered', 'cancelled']) })
          .parse(body).status,
      );
    }
    if (section === 'distributors' && id) return reviewApplication(ctx, id, body);
    if (section === 'settings' && !id) return settings(ctx, body);
  }
  assert(false, 404, 'Ruta administrativa no encontrada.');
}
