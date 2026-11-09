import { z } from 'zod';
import { pool, rows, transaction, type Db } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { marketSchema, uuid } from './validation';
import { products } from './catalog';
import { pricing } from './pricing';
export async function cart(ctx: Context, market: string, db: Db = pool()) {
  const [region] = await rows(db, 'SELECT currency FROM markets WHERE code=$1', [market]);
  assert(region, 404, 'Mercado no encontrado.');
  const commercial = await pricing(db, ctx.user, market);
  const items = await rows(
    db,
    `SELECT v.id AS "variantId",p.id AS "productId",CASE WHEN p.market='us' THEN COALESCE(p.name_en,p.name) ELSE p.name END AS name,
 p.image,v.name AS "variantName",CASE WHEN $3::boolean THEN COALESCE(v.wholesale_price_minor,v.price_minor) ELSE v.price_minor END AS "priceMinor",ci.quantity,v.stock,p.active AND v.active AS available
 FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id
 WHERE c.owner_key=$1 AND c.market=$2 ORDER BY p.name,v.name`,
    [ctx.ownerKey, market, commercial.wholesale],
  );
  return {
    cart: {
      items,
      subtotalMinor: items.reduce((sum, i) => sum + i.priceMinor * i.quantity, 0),
      currency: region.currency,
      pricingMode: commercial.wholesale ? 'wholesale' : 'retail',
      minOrderQuantity: commercial.minOrderQuantity,
    },
  };
}
export async function updateCart(ctx: Context, body: unknown, add: boolean) {
  const input = z
    .object({
      market: marketSchema,
      variantId: uuid,
      quantity: z
        .number()
        .int()
        .min(add ? 1 : 0)
        .max(99),
    })
    .parse(body);
  return transaction(async (db) => {
    if (!add && input.quantity === 0) {
      const [existingCart] = await rows(
        db,
        'SELECT id FROM carts WHERE owner_key=$1 AND market=$2 FOR UPDATE',
        [ctx.ownerKey, input.market],
      );
      if (existingCart)
        await db.query('DELETE FROM cart_items WHERE cart_id=$1 AND variant_id=$2', [
          existingCart.id,
          input.variantId,
        ]);
      return cart(ctx, input.market, db);
    }
    const [variant] = await rows(
      db,
      'SELECT v.stock FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.market=$2 AND v.active AND p.active',
      [input.variantId, input.market],
    );
    assert(variant, 404, 'Variante no disponible en este mercado.');
    const [target] = await rows(
      db,
      'INSERT INTO carts(owner_key,market) VALUES($1,$2) ON CONFLICT(owner_key,market) DO UPDATE SET updated_at=now() RETURNING id',
      [ctx.ownerKey, input.market],
    );
    const [existing] = await rows(
      db,
      'SELECT quantity FROM cart_items WHERE cart_id=$1 AND variant_id=$2',
      [target.id, input.variantId],
    );
    const quantity = add ? (existing?.quantity || 0) + input.quantity : input.quantity;
    assert(
      quantity <= 99 && quantity <= variant.stock,
      409,
      'La cantidad solicitada supera el inventario disponible.',
    );
    if (quantity === 0)
      await db.query('DELETE FROM cart_items WHERE cart_id=$1 AND variant_id=$2', [
        target.id,
        input.variantId,
      ]);
    else
      await db.query(
        'INSERT INTO cart_items(cart_id,variant_id,quantity) VALUES($1,$2,$3) ON CONFLICT(cart_id,variant_id) DO UPDATE SET quantity=EXCLUDED.quantity',
        [target.id, input.variantId, quantity],
      );
    return cart(ctx, input.market, db);
  });
}
export async function favorites(ctx: Context, market: string) {
  return { items: await products(market, { ownerKey: ctx.ownerKey }) };
}
export async function updateFavorite(ctx: Context, body: unknown, remove: boolean) {
  const input = z.object({ market: marketSchema, productId: uuid }).parse(body);
  if (remove)
    await pool().query('DELETE FROM favorites WHERE owner_key=$1 AND market=$2 AND product_id=$3', [
      ctx.ownerKey,
      input.market,
      input.productId,
    ]);
  else {
    const [found] = await rows(
      pool(),
      'SELECT id FROM products WHERE id=$1 AND market=$2 AND active',
      [input.productId, input.market],
    );
    assert(found, 404, 'Producto no encontrado.');
    await pool().query(
      'INSERT INTO favorites(owner_key,market,product_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
      [ctx.ownerKey, input.market, input.productId],
    );
  }
  return favorites(ctx, input.market);
}
