import type { MetadataRoute } from 'next';
import { pool, rows } from '@/lib/server/db';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL || 'http://localhost:3000';
  const pages: MetadataRoute.Sitemap = ['us', 'do', 've'].flatMap((m) =>
    ['', '/shop', '/academy', '/distributors', '/about', '/contact'].map((p) => ({
      url: `${base}/${m}${p}`,
      alternates: {
        languages: {
          'en-US': `${base}/us${p}`,
          'es-DO': `${base}/do${p}`,
          'es-VE': `${base}/ve${p}`,
        },
      },
    })),
  );
  const entries = await rows<{ market: string; slug: string; kind: string }>(
    pool(),
    "SELECT market,slug,'product' AS kind FROM products WHERE active=true UNION ALL SELECT market,slug,'academy' AS kind FROM courses WHERE active=true",
  );
  for (const entry of entries) {
    pages.push({ url: `${base}/${entry.market}/${entry.kind}/${entry.slug}` });
  }
  return pages;
}
