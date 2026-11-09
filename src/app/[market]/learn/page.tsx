import { Suspense } from 'react';
import { LearnPage } from '@/components/store/learn-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'learn', 'learn', 'learningDescription');
}
export default function Page() {
  return (
    <Suspense>
      <LearnPage />
    </Suspense>
  );
}
