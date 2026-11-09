import { ProductPage } from '@/components/store/product-page';
import { storeMetadata, safeJsonLd } from '@/components/store/metadata';
import { products } from '@/lib/server/catalog';
import { notFound } from 'next/navigation';
import { isMarket } from '@/lib/i18n';
import { cache } from 'react';
const readProduct = cache(async (market: string, slug: string) => {
  if (!isMarket(market)) return null;
  return (await products(market, { slug }))[0] ?? null;
});
type Props = { params: Promise<{ market: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { market, slug } = await params;
  const p = await readProduct(market, slug);
  if (!p) notFound();
  const base = storeMetadata(market, `product/${slug}`, 'shop', 'shopDescription');
  return p
    ? {
        ...base,
        title: p.name,
        description: p.description,
        openGraph: {
          ...base.openGraph,
          title: p.name,
          description: p.description,
          images: p.image ? [p.image] : [],
        },
      }
    : base;
}
export default async function Page({ params }: Props) {
  const { market, slug } = await params;
  const p = await readProduct(market, slug);
  if (!p) notFound();
  return (
    <>
      {p && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd({
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: p.name,
              description: p.description,
              image: p.image,
              brand: { '@type': 'Brand', name: 'ISB Nails' },
            }),
          }}
        />
      )}
      <ProductPage slug={slug} />
    </>
  );
}
