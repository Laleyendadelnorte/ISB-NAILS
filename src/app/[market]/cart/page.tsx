import { Suspense } from 'react';
import { CartPage } from '@/components/store/cart-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'cart', 'cart', 'bagNote');
}
export default function Page() {
  return (
    <Suspense>
      <CartPage />
    </Suspense>
  );
}
