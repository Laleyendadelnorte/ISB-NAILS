import { randomUUID } from 'node:crypto';
import { pool, rows, transaction, event, audit, type Db } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { checkoutSchema } from './validation';
import { hash, requireUser, authorize } from './security';
import { pricing, assertMinimumOrder } from './pricing';
export function calculateTotals(
  subtotalMinor: number,
  discountPercent: number,
  shippingMinor: number,
  taxBps: number,
) {
  assert(Number.isSafeInteger(subtotalMinor) && subtotalMinor >= 0, 400, 'Subtotal inválido.');
  const discountMinor = Math.floor((subtotalMinor * discountPercent) / 100);
  const taxMinor = Math.round(((subtotalMinor - discountMinor) * taxBps) / 10000);
  const totalMinor = subtotalMinor - discountMinor + shippingMinor + taxMinor;
  assert(
    Number.isSafeInteger(totalMinor) && totalMinor <= 2_000_000_000,
    400,
    'El total excede el límite de este checkout.',
  );
  return { subtotalMinor, discountMinor, shippingMinor, taxMinor, totalMinor };
}
const transitions: Record<string, string[]> = {
  paid: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
export function canTransition(from: string, to: string) {
  return transitions[from]?.includes(to) || false;
}
export async function orderById(db: Db, id: string) {
  const [o] = await rows(db, 'SELECT * FROM orders WHERE id=$1', [id]);
  assert(o, 404, 'Pedido no encontrado.');
  const items = await rows(
    db,
    'SELECT variant_id AS "variantId",product_id AS "productId",name,variant_name AS "variantName",sku,image,quantity,price_minor AS "priceMinor" FROM order_items WHERE order_id=$1 ORDER BY name',
    [id],
  );
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    totalMinor: o.total_minor,
    subtotalMinor: o.subtotal_minor,
    discountMinor: o.discount_minor,
    shippingMinor: o.shipping_minor,
    taxMinor: o.tax_minor,
    currency: o.currency,
    market: o.market,
    createdAt: o.created_at,
    items,
    paymentMode: o.payment_mode,
    paymentStatus: o.payment_status,
    name: o.customer_name,
    email: o.email,
    address: o.address,
  };
}
export async function checkout(ctx: Context, body: unknown) {
  const input = checkoutSchema.parse(body);
  assert(
    (process.env.PAYMENT_MODE || 'test') === 'test',
    503,
    'Los pagos reales no están configurados. Utiliza el modo de prueba.',
  );
  const expected = { us: 'US', do: 'DO', ve: 'VE' }[input.market];
  assert(
    input.address.country === expected,
    400,
    'La dirección debe pertenecer al mercado seleccionado.',
  );
  const requestHash = hash(JSON.stringify(input));
  return transaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
      ctx.ownerKey + ':' + input.idempotencyKey,
    ]);
    const [previous] = await rows(
      db,
      'SELECT id,request_hash FROM orders WHERE owner_key=$1 AND idempotency_key=$2',
      [ctx.ownerKey, input.idempotencyKey],
    );
    if (previous) {
      assert(
        previous.request_hash === requestHash,
        409,
        'Esta clave de checkout ya se utilizó con otros datos.',
      );
      return { order: await orderById(db, previous.id) };
    }
    const [cart] = await rows(
      db,
      'SELECT id FROM carts WHERE owner_key=$1 AND market=$2 FOR UPDATE',
      [ctx.ownerKey, input.market],
    );
    assert(cart, 400, 'Tu carrito está vacío.');
    const commercial = await pricing(db, ctx.user, input.market, true);
    const lines = await rows(
      db,
      `SELECT ci.quantity,v.*,CASE WHEN $2::boolean THEN COALESCE(v.wholesale_price_minor,v.price_minor) ELSE v.price_minor END effective_price,p.id product_id,p.name product_name,p.image,p.active product_active,p.market FROM cart_items ci JOIN variants v ON v.id=ci.variant_id
   JOIN products p ON p.id=v.product_id WHERE ci.cart_id=$1 ORDER BY v.id FOR UPDATE OF v`,
      [cart.id, commercial.wholesale],
    );
    assert(lines.length > 0, 400, 'Tu carrito está vacío.');
    assert(lines.length <= 100, 400, 'El carrito supera el máximo de productos.');
    assertMinimumOrder(
      commercial,
      lines.reduce((sum, line) => sum + line.quantity, 0),
    );
    for (const line of lines) {
      assert(
        line.market === input.market && line.active && line.product_active,
        409,
        'Un producto ya no está disponible.',
      );
      assert(
        line.stock >= line.quantity,
        409,
        `Inventario insuficiente para ${line.product_name}.`,
      );
    }
    const [market] = await rows(db, 'SELECT * FROM markets WHERE code=$1', [input.market]);
    let coupon;
    if (input.coupon) {
      [coupon] = await rows(db, 'SELECT * FROM coupons WHERE market=$1 AND code=$2 FOR UPDATE', [
        input.market,
        input.coupon,
      ]);
      assert(
        coupon?.active &&
          coupon.uses < coupon.max_uses &&
          (!coupon.expires_at || new Date(coupon.expires_at) > new Date()),
        400,
        'Cupón inválido, vencido o agotado.',
      );
    }
    const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.effective_price, 0);
    const totals = calculateTotals(
      subtotal,
      coupon?.percent || 0,
      market.shipping_minor,
      market.tax_bps,
    );
    const number =
      'DEMO-' + input.market.toUpperCase() + '-' + randomUUID().slice(0, 8).toUpperCase();
    const [created] = await rows(
      db,
      `INSERT INTO orders(number,user_id,owner_key,market,currency,customer_name,email,address,subtotal_minor,discount_minor,shipping_minor,tax_minor,total_minor,coupon_id,idempotency_key,request_hash)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
      [
        number,
        ctx.user?.id || null,
        ctx.ownerKey,
        input.market,
        market.currency,
        input.name,
        input.email,
        JSON.stringify(input.address),
        totals.subtotalMinor,
        totals.discountMinor,
        totals.shippingMinor,
        totals.taxMinor,
        totals.totalMinor,
        coupon?.id || null,
        input.idempotencyKey,
        requestHash,
      ],
    );
    for (const line of lines) {
      await db.query('UPDATE variants SET stock=stock-$1 WHERE id=$2', [line.quantity, line.id]);
      await db.query(
        'INSERT INTO order_items(order_id,variant_id,product_id,name,variant_name,sku,image,quantity,price_minor) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [
          created.id,
          line.id,
          line.product_id,
          line.product_name,
          line.name,
          line.sku,
          line.image,
          line.quantity,
          line.effective_price,
        ],
      );
      await db.query(
        'INSERT INTO inventory_movements(market,variant_id,delta,reason,actor_id,order_id) VALUES($1,$2,$3,$4,$5,$6)',
        [input.market, line.id, -line.quantity, 'checkout.test', ctx.user?.id || null, created.id],
      );
    }
    if (coupon) await db.query('UPDATE coupons SET uses=uses+1 WHERE id=$1', [coupon.id]);
    await db.query('DELETE FROM cart_items WHERE cart_id=$1', [cart.id]);
    await event(db, input.market, 'order.test_paid', {
      orderId: created.id,
      number,
      currency: market.currency,
      totalMinor: totals.totalMinor,
    });
    return { order: await orderById(db, created.id) };
  });
}
export async function myOrders(ctx: Context) {
  const user = requireUser(ctx.user);
  const found = await rows(
    pool(),
    'SELECT id FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',
    [user.id],
  );
  return { items: await Promise.all(found.map((o) => orderById(pool(), o.id))) };
}
export async function changeOrderStatus(ctx: Context, id: string, status: string) {
  return transaction(async (db) => {
    const [order] = await rows(db, 'SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id]);
    assert(order, 404, 'Pedido no encontrado.');
    const actor = authorize(ctx.user, 'orders', order.market);
    assert(
      actor.role !== 'warehouse' || ['processing', 'shipped', 'delivered'].includes(status),
      403,
      'Almacén no puede cancelar pedidos.',
    );
    assert(
      canTransition(order.status, status),
      409,
      'Transición de estado de pedido no permitida.',
    );
    if (status === 'cancelled') {
      const items = await rows(
        db,
        'SELECT variant_id,quantity FROM order_items WHERE order_id=$1 ORDER BY variant_id',
        [id],
      );
      for (const item of items) {
        await db.query('UPDATE variants SET stock=stock+$1 WHERE id=$2', [
          item.quantity,
          item.variant_id,
        ]);
        await db.query(
          'INSERT INTO inventory_movements(market,variant_id,delta,reason,actor_id,order_id) VALUES($1,$2,$3,$4,$5,$6)',
          [order.market, item.variant_id, item.quantity, 'order.cancelled', actor.id, id],
        );
      }
    }
    await db.query(
      "UPDATE orders SET status=$2,updated_at=now(),payment_status=CASE WHEN $2='cancelled' THEN 'test_refunded' ELSE payment_status END WHERE id=$1",
      [id, status],
    );
    await audit(db, actor.id, order.market, 'order.status_changed', 'order', id, {
      from: order.status,
      to: status,
    });
    await event(db, order.market, 'order.' + status, { orderId: id });
    return { order: await orderById(db, id) };
  });
}
