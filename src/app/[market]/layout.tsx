import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isMarket, marketInfo } from '@/lib/i18n';
import { StoreShell } from '@/components/store/store-shell';
import '@/styles/store.css';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string }>;
}): Promise<Metadata> {
  const { market } = await params;
  if (!isMarket(market)) return {};
  return {
    title: { default: `ISB Nails — ${marketInfo[market].name}`, template: '%s | ISB Nails' },
    description:
      market === 'us'
        ? 'Professional nail essentials, education and inspiration.'
        : 'Esenciales profesionales, formación e inspiración para tu arte.',
    alternates: {
      languages: { 'es-DO': '/do', 'en-US': '/us', 'es-VE': '/ve', 'x-default': '/do' },
    },
  };
}
export default async function MarketLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ market: string }>;
}) {
  const { market } = await params;
  if (!isMarket(market)) notFound();
  return <StoreShell market={market}>{children}</StoreShell>;
}
