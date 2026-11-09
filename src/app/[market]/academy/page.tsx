import { Suspense } from 'react';
import { AcademyPage } from '@/components/store/academy-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'academy', 'academy', 'academyPageDescription');
}
export default function Page() {
  return (
    <Suspense>
      <AcademyPage />
    </Suspense>
  );
}
