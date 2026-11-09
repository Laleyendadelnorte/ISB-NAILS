import { rows, pool, type Db } from './db';
import { assert } from './errors';
export type ProductOptions = {
  slug?: string;
  id?: string;
  query?: string;
  category?: string;
  sort?: string;
  includeInactive?: boolean;
  includeWholesale?: boolean;
  wholesale?: boolean;
  ownerKey?: string;
};
export async function products(market: string, options: ProductOptions = {}, db: Db = pool()) {
  const values: unknown[] = [market];
  const where = ['p.market=$1'];
  const add = (sql: string, v: unknown) => {
    values.push(v);
    where.push(sql.replaceAll('?', `$${values.length}`));
  };
  if (!options.includeInactive) where.push('p.active=true');
  if (options.slug) add('p.slug=?', options.slug);
  if (options.id) add('p.id=?', options.id);
  if (options.query)
    add('(p.name ILIKE ? OR p.description ILIKE ?)', `%${options.query.slice(0, 100)}%`);
  if (options.category && options.category !== 'all') add('p.category=?', options.category);
  if (options.ownerKey)
    add(
      'EXISTS(SELECT 1 FROM favorites f WHERE f.product_id=p.id AND f.market=p.market AND f.owner_key=?)',
      options.ownerKey,
    );
  const clause = where.join(' AND ');
  const records = await rows(
    db,
    `SELECT p.*,m.currency,COALESCE(jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'name',v.name,'color',v.color,'size',v.size,
 'priceMinor',${options.wholesale ? 'COALESCE(v.wholesale_price_minor,v.price_minor)' : 'v.price_minor'},'stock',v.stock${options.includeInactive ? ",'active',v.active" : ''}${options.includeWholesale ? ",'wholesalePriceMinor',v.wholesale_price_minor" : ''}) ORDER BY v.sku) FILTER(WHERE v.id IS NOT NULL),'[]') variants
 FROM products p JOIN markets m ON m.code=p.market LEFT JOIN variants v ON v.product_id=p.id ${options.includeInactive ? '' : 'AND v.active=true'} WHERE ${clause} GROUP BY p.id,m.currency ORDER BY p.featured DESC,p.created_at,p.name`,
    values,
  );
  const mapped = records.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: market === 'us' ? p.name_en || p.name : p.name,
    description: p.description,
    category: p.category,
    image: p.image,
    images: p.images.length ? p.images : [p.image],
    priceMinor: p.variants.length
      ? Math.min(...p.variants.map((v: { priceMinor: number }) => v.priceMinor))
      : 0,
    currency: p.currency,
    stock: p.variants.reduce((sum: number, v: { stock: number }) => sum + v.stock, 0),
    featured: p.featured,
    active: p.active,
    market: p.market,
    variants: p.variants,
  }));
  if (options.sort === 'price-asc') mapped.sort((a, b) => a.priceMinor - b.priceMinor);
  if (options.sort === 'price-desc') mapped.sort((a, b) => b.priceMinor - a.priceMinor);
  if (options.sort === 'name') mapped.sort((a, b) => a.name.localeCompare(b.name));
  return mapped;
}
export async function product(market: string, slug: string) {
  const [result] = await products(market, { slug });
  assert(result, 404, 'Producto no encontrado.');
  return { product: result };
}
export async function markets(db: Db = pool()) {
  return rows(
    db,
    'SELECT code,name,locale,currency,shipping_minor AS "shippingMinor",tax_bps AS "taxBps",demo,contact_email AS "contactEmail" FROM markets ORDER BY code',
  );
}
