import { Suspense } from 'react';
import { ContactPage } from '@/components/store/information-pages';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, 'contact', 'contact', 'contactDescription');
}
export default function Page() {
  return (
    <Suspense>
      <ContactPage />
    </Suspense>
  );
}
