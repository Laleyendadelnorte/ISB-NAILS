import { z } from 'zod';
import { pool, rows, transaction, audit, event } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { authorize } from './security';
import { marketSchema, name, money, slug, imagePath, uuid } from './validation';
import { products } from './catalog';
export async function createProduct(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      name,
      nameEn: name.optional(),
      slug,
      category: z.string().trim().min(2).max(80),
      description: z.string().trim().min(10).max(5000),
      image: imagePath,
      images: z.array(imagePath).min(1).max(10).optional(),
      priceMinor: money,
      stock: z.number().int().min(0).max(1000000),
      sku: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9_-]+$/)
        .max(80),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'catalog', input.market);
  const gallery = Array.from(new Set([input.image, ...(input.images || [])]));
  assert(gallery.length <= 10, 400, 'La galería admite diez imágenes, incluida la principal.');
  return transaction(async (db) => {
    const [created] = await rows(
      db,
      'INSERT INTO products(market,slug,name,name_en,category,description,image,images) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [
        input.market,
        input.slug,
        input.name,
        input.nameEn || null,
        input.category,
        input.description,
        input.image,
        JSON.stringify(gallery),
      ],
    );
    const [variant] = await rows(
      db,
      'INSERT INTO variants(product_id,sku,price_minor,stock) VALUES($1,$2,$3,$4) RETURNING id',
      [created.id, input.sku, input.priceMinor, input.stock],
    );
    if (input.stock)
      await db.query(
        'INSERT INTO inventory_movements(market,variant_id,delta,reason,actor_id) VALUES($1,$2,$3,$4,$5)',
        [input.market, variant.id, input.stock, 'product.created', actor.id],
      );
    await audit(db, actor.id, input.market, 'product.created', 'product', created.id, {
      name: input.name,
      sku: input.sku,
    });
    const [product] = await products(
      input.market,
      { id: created.id, includeInactive: true, includeWholesale: true },
      db,
    );
    return { product };
  });
}
export async function patchProduct(ctx: Context, id: string, body: unknown) {
  uuid.parse(id);
  const input = z
    .object({
      market: marketSchema,
      name: name.optional(),
      nameEn: name.optional(),
      description: z.string().trim().min(10).max(5000).optional(),
      priceMinor: money.optional(),
      active: z.boolean().optional(),
      image: imagePath.optional(),
      images: z.array(imagePath).min(1).max(10).optional(),
      category: z.string().min(2).max(80).optional(),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'catalog', input.market);
  return transaction(async (db) => {
    const [existing] = await rows(
      db,
      'SELECT id,image,images FROM products WHERE id=$1 AND market=$2 FOR UPDATE',
      [id, input.market],
    );
    assert(existing, 404, 'Producto no encontrado en este mercado.');
    const gallery = Array.from(
      new Set([input.image ?? existing.image, ...(input.images ?? existing.images)]),
    );
    assert(gallery.length <= 10, 400, 'La galería admite diez imágenes, incluida la principal.');
    await db.query(
      'UPDATE products SET name=COALESCE($3,name),name_en=COALESCE($4,name_en),description=COALESCE($5,description),active=COALESCE($6,active),image=COALESCE($7,image),category=COALESCE($8,category),images=$9::jsonb WHERE id=$1 AND market=$2',
      [
        id,
        input.market,
        input.name ?? null,
        input.nameEn ?? null,
        input.description ?? null,
        input.active ?? null,
        input.image ?? null,
        input.category ?? null,
        JSON.stringify(gallery),
      ],
    );
    if (input.priceMinor !== undefined)
      await db.query('UPDATE variants SET price_minor=$2 WHERE product_id=$1', [
        id,
        input.priceMinor,
      ]);
    await audit(db, actor.id, input.market, 'product.updated', 'product', id, input);
    const [product] = await products(
      input.market,
      { id, includeInactive: true, includeWholesale: true },
      db,
    );
    return { product };
  });
}
export async function adjustInventory(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      variantId: uuid,
      delta: z
        .number()
        .int()
        .min(-1000000)
        .max(1000000)
        .refine((v) => v !== 0),
      reason: z.string().trim().min(3).max(300),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'inventory', input.market);
  return transaction(async (db) => {
    const [variant] = await rows(
      db,
      'SELECT v.stock FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.market=$2 FOR UPDATE OF v',
      [input.variantId, input.market],
    );
    assert(variant, 404, 'Variante no encontrada en este mercado.');
    assert(
      variant.stock + input.delta >= 0 && variant.stock + input.delta <= 1000000,
      409,
      'El ajuste dejaría el inventario fuera de los límites permitidos.',
    );
    await db.query('UPDATE variants SET stock=stock+$2 WHERE id=$1', [
      input.variantId,
      input.delta,
    ]);
    const [movement] = await rows(
      db,
      'INSERT INTO inventory_movements(market,variant_id,delta,reason,actor_id) VALUES($1,$2,$3,$4,$5) RETURNING id,market,variant_id AS "variantId",delta,reason,created_at AS "createdAt"',
      [input.market, input.variantId, input.delta, input.reason, actor.id],
    );
    await audit(db, actor.id, input.market, 'inventory.adjusted', 'variant', input.variantId, {
      delta: input.delta,
      reason: input.reason,
    });
    if (variant.stock + input.delta <= 5)
      await event(db, input.market, 'inventory.low', {
        variantId: input.variantId,
        stock: variant.stock + input.delta,
      });
    return { movement, stock: variant.stock + input.delta };
  });
}
export async function inventory(market: string) {
  return {
    items: await rows(
      pool(),
      `SELECT i.id,i.market,i.variant_id AS "variantId",v.sku,p.name,i.delta,i.reason,i.actor_id AS "actorId",i.order_id AS "orderId",i.created_at AS "createdAt"
 FROM inventory_movements i JOIN variants v ON v.id=i.variant_id JOIN products p ON p.id=v.product_id WHERE i.market=$1 ORDER BY i.created_at DESC LIMIT 200`,
      [market],
    ),
  };
}
