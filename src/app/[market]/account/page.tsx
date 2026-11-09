import { Suspense } from 'react';
import { AccountPage } from '@/components/store/account-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'account', 'account', 'welcomeDescription');
}
export default function Page() {
  return (
    <Suspense>
      <AccountPage />
    </Suspense>
  );
}
