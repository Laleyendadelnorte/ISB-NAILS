import { Suspense } from 'react';
import { AboutPage } from '@/components/store/information-pages';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'about', 'about', 'aboutDescription');
}
export default function Page() {
  return (
    <Suspense>
      <AboutPage />
    </Suspense>
  );
}
