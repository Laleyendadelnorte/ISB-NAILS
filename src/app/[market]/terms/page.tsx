import { Suspense } from 'react';
import { LegalPage } from '@/components/store/information-pages';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'terms', 'terms', 'termsBody');
}
export default function Page() {
  return (
    <Suspense>
      <LegalPage kind="terms" />
    </Suspense>
  );
}
