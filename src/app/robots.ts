import type { MetadataRoute } from 'next';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      ...(process.env.INDEXABLE === 'true'
        ? { allow: '/', disallow: ['/admin', '/api/', '/*/account', '/*/checkout', '/*/learn'] }
        : { disallow: '/' }),
    },
    sitemap: `${process.env.APP_URL || 'http://localhost:3000'}/sitemap.xml`,
  };
}
