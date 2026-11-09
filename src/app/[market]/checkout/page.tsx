import { Suspense } from 'react';
import { CheckoutPage } from '@/components/store/checkout-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'checkout', 'checkout', 'checkoutDemo');
}
export default function Page() {
  return (
    <Suspense>
      <CheckoutPage />
    </Suspense>
  );
}
