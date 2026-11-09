import { Suspense } from 'react';
import { DistributorPage } from '@/components/store/distributor-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'distributors', 'distributors', 'distributorDescription');
}
export default function Page() {
  return (
    <Suspense>
      <DistributorPage />
    </Suspense>
  );
}
