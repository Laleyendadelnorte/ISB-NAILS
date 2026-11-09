import { Suspense } from 'react';
import { CatalogPage } from '@/components/store/catalog-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'favorites', 'favorites', 'favoritesDescription');
}
export default function Page() {
  return (
    <Suspense>
      <CatalogPage favorites />
    </Suspense>
  );
}
