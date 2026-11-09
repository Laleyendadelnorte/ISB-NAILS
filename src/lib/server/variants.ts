import { z } from 'zod';
import { rows, transaction, audit } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { authorize } from './security';
import { marketSchema, money, uuid } from './validation';
const variantName = z.string().trim().min(1).max(120);
const optionalLabel = z.string().trim().max(80).nullable().optional();
const variantColumns =
  'id,sku,name,size,color,price_minor AS "priceMinor",wholesale_price_minor AS "wholesalePriceMinor",stock,active,product_id AS "productId"';
export async function createVariant(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      productId: uuid,
      sku: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9_-]+$/)
        .max(80),
      name: variantName,
      size: optionalLabel,
      color: optionalLabel,
      priceMinor: money,
      wholesalePriceMinor: money.nullable().optional(),
      stock: z.number().int().min(0).max(1000000).default(0),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'catalog', input.market);
  return transaction(async (db) => {
    const [product] = await rows(
      db,
      'SELECT id FROM products WHERE id=$1 AND market=$2 FOR UPDATE',
      [input.productId, input.market],
    );
    assert(product, 404, 'Producto no encontrado en este mercado.');
    const [variant] = await rows(
      db,
      `INSERT INTO variants(product_id,sku,name,size,color,price_minor,wholesale_price_minor,stock) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${variantColumns}`,
      [
        input.productId,
        input.sku,
        input.name,
        input.size || null,
        input.color || null,
        input.priceMinor,
        input.wholesalePriceMinor ?? null,
        input.stock,
      ],
    );
    if (input.stock)
      await db.query(
        'INSERT INTO inventory_movements(market,variant_id,delta,reason,actor_id) VALUES($1,$2,$3,$4,$5)',
        [input.market, variant.id, input.stock, 'variant.created', actor.id],
      );
    await audit(db, actor.id, input.market, 'variant.created', 'variant', variant.id, {
      productId: input.productId,
      sku: input.sku,
      stock: input.stock,
    });
    return { variant };
  });
}
export async function patchVariant(ctx: Context, id: string, body: unknown) {
  uuid.parse(id);
  const input = z
    .object({
      market: marketSchema,
      name: variantName.optional(),
      size: optionalLabel,
      color: optionalLabel,
      priceMinor: money.optional(),
      wholesalePriceMinor: money.nullable().optional(),
      active: z.boolean().optional(),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'catalog', input.market);
  return transaction(async (db) => {
    const [existing] = await rows(
      db,
      'SELECT v.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.market=$2 FOR UPDATE OF v',
      [id, input.market],
    );
    assert(existing, 404, 'Variante no encontrada en este mercado.');
    const [variant] = await rows(
      db,
      `UPDATE variants SET name=COALESCE($2,name),size=CASE WHEN $3::boolean THEN $4::text ELSE size END,color=CASE WHEN $5::boolean THEN $6::text ELSE color END,
   price_minor=COALESCE($7,price_minor),wholesale_price_minor=CASE WHEN $8::boolean THEN $9::integer ELSE wholesale_price_minor END,active=COALESCE($10,active) WHERE id=$1 RETURNING ${variantColumns}`,
      [
        id,
        input.name ?? null,
        input.size !== undefined,
        input.size || null,
        input.color !== undefined,
        input.color || null,
        input.priceMinor ?? null,
        input.wholesalePriceMinor !== undefined,
        input.wholesalePriceMinor ?? null,
        input.active ?? null,
      ],
    );
    await audit(db, actor.id, input.market, 'variant.updated', 'variant', id, input);
    return { variant };
  });
}
