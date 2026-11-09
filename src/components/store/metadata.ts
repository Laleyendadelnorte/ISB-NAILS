import type { Metadata } from 'next';
import { getCopy, isMarket, marketInfo, type CopyKey } from '@/lib/i18n';
export function storeMetadata(
  market: string,
  path = '',
  titleKey?: CopyKey,
  descriptionKey?: CopyKey,
): Metadata {
  if (!isMarket(market)) return {};
  const t = getCopy(market),
    suffix = path ? `/${path.replace(/^\//, '')}` : '';
  return {
    title: titleKey ? t[titleKey] : `ISB Nails — ${marketInfo[market].name}`,
    description: descriptionKey ? t[descriptionKey] : t.heroDescription,
    alternates: {
      canonical: `/${market}${suffix}`,
      languages: {
        'es-DO': `/do${suffix}`,
        'en-US': `/us${suffix}`,
        'es-VE': `/ve${suffix}`,
        'x-default': `/do${suffix}`,
      },
    },
    openGraph: {
      title: titleKey ? `${t[titleKey]} | ISB Nails` : 'ISB Nails',
      description: descriptionKey ? t[descriptionKey] : t.heroDescription,
      locale: marketInfo[market].locale.replace('-', '_'),
      url: `/${market}${suffix}`,
    },
  };
}
export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
