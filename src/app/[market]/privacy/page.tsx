import { Suspense } from 'react';
import { LegalPage } from '@/components/store/information-pages';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'privacy', 'privacy', 'privacyBody');
}
export default function Page() {
  return (
    <Suspense>
      <LegalPage kind="privacy" />
    </Suspense>
  );
}
