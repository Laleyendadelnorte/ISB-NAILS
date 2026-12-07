import { z } from 'zod';
import { pool, rows, transaction, event, audit } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { marketSchema, name, email, uuid } from './validation';
import { requireUser, authorize, hash, rateLimit } from './security';
import { products } from './catalog';
import { limitByAddress } from './abuse-limits';
import { pricing } from './pricing';
export const applicationSelect = `SELECT id,user_id AS "userId",market,business_name AS "businessName",name,email,phone,message,status,tier,created_at AS "createdAt",reviewed_at AS "reviewedAt" FROM distributor_applications`;
export async function apply(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      businessName: name,
      name,
      email,
      phone: z.string().trim().min(6).max(40),
      message: z.string().trim().min(10).max(3000),
    })
    .parse(body);
  await limitByAddress(ctx, 'distributor', 20, 3600);
  await rateLimit(pool(), 'distributor:' + hash(input.email), 5, 3600);
  return transaction(async (db) => {
    if (ctx.user) {
      const [existing] = await rows(
        db,
        'SELECT id FROM distributor_applications WHERE user_id=$1 AND market=$2',
        [ctx.user.id, input.market],
      );
      assert(!existing, 409, 'Ya tienes una solicitud para este mercado.');
    }
    const [created] = await rows(
      db,
      'INSERT INTO distributor_applications(user_id,market,business_name,name,email,phone,message) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [
        ctx.user?.id || null,
        input.market,
        input.businessName,
        input.name,
        input.email,
        input.phone,
        input.message,
      ],
    );
    await event(db, input.market, 'distributor.applied', { applicationId: created.id });
    const [application] = await rows(db, applicationSelect + ' WHERE id=$1', [created.id]);
    return { application };
  });
}
export async function myDistributor(ctx: Context) {
  const user = requireUser(ctx.user);
  const market = marketSchema.parse(ctx.url.searchParams.get('market') || user.market);
  const [application] = await rows(
    pool(),
    applicationSelect + ' WHERE user_id=$1 AND market=$2 ORDER BY created_at DESC LIMIT 1',
    [user.id, market],
  );
  const [account] = await rows(
    pool(),
    'SELECT id,market,tier,active,min_order_quantity AS "minOrderQuantity",created_at AS "createdAt" FROM distributor_accounts WHERE user_id=$1 AND market=$2',
    [user.id, market],
  );
  return { application: application || null, account: account || null };
}
export async function wholesale(ctx: Context, market: string) {
  const user = requireUser(ctx.user);
  const commercial = await pricing(pool(), user, market);
  assert(commercial.wholesale, 403, 'El catálogo mayorista requiere aprobación para este mercado.');
  return {
    items: await products(market, { wholesale: true }),
    minOrderQuantity: commercial.minOrderQuantity,
    demo: true,
  };
}
export async function reviewApplication(ctx: Context, id: string, body: unknown) {
  uuid.parse(id);
  const input = z
    .object({
      status: z.enum(['approved', 'rejected']),
      tier: z.enum(['standard', 'premium', 'professional']).optional(),
      minOrderQuantity: z.number().int().min(1).max(1000).optional(),
    })
    .parse(body);
  return transaction(async (db) => {
    const [application] = await rows(
      db,
      'SELECT * FROM distributor_applications WHERE id=$1 FOR UPDATE',
      [id],
    );
    assert(application, 404, 'Solicitud no encontrada.');
    const actor = authorize(ctx.user, 'distributors', application.market);
    assert(
      actor.role !== 'sales_support',
      403,
      'La aprobación requiere administración regional o global.',
    );
    assert(
      input.status !== 'approved' || application.user_id,
      409,
      'Esta solicitud no tiene una cuenta vinculada. La persona debe iniciar sesión y enviar una nueva solicitud para recibir acceso.',
    );
    await db.query(
      'UPDATE distributor_applications SET status=$2,tier=$3,reviewed_by=$4,reviewed_at=now() WHERE id=$1',
      [id, input.status, input.tier || 'standard', actor.id],
    );
    if (input.status === 'approved') {
      await db.query(
        `INSERT INTO distributor_accounts(application_id,user_id,market,tier,min_order_quantity) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(user_id,market) DO UPDATE SET active=true,tier=EXCLUDED.tier,application_id=EXCLUDED.application_id,min_order_quantity=EXCLUDED.min_order_quantity`,
        [
          id,
          application.user_id,
          application.market,
          input.tier || 'standard',
          input.minOrderQuantity || 6,
        ],
      );
      await db.query("UPDATE users SET role='distributor' WHERE id=$1 AND role='customer'", [
        application.user_id,
      ]);
    } else {
      await db.query('UPDATE distributor_accounts SET active=false WHERE application_id=$1', [id]);
    }
    await audit(
      db,
      actor.id,
      application.market,
      'distributor.' + input.status,
      'distributor_application',
      id,
      { status: input.status, tier: input.tier || 'standard' },
    );
    await event(db, application.market, 'distributor.' + input.status, {
      applicationId: id,
      userId: application.user_id,
    });
    const [updated] = await rows(db, applicationSelect + ' WHERE id=$1', [id]);
    return { application: updated };
  });
}
