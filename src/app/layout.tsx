import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import './fonts.css';
export const metadata: Metadata = {
  title: { default: 'ISB Nails Global', template: '%s | ISB Nails' },
  description: 'Cosmética profesional, formación ESPROU y comunidad de distribuidores.',
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  robots:
    process.env.INDEXABLE === 'true'
      ? { index: true, follow: true }
      : { index: false, follow: false },
};
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const market = (await headers()).get('x-isb-market');
  const lang = market === 'us' ? 'en-US' : market === 've' ? 'es-VE' : 'es-DO';
  return (
    <html lang={lang}>
      <head>
        <link
          rel="preload"
          href="/fonts/cormorant-garamond-400.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/manrope-400.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
