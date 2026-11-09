import { HomePage } from '@/components/store/home-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return storeMetadata(market, '', 'home', 'heroDescription');
}
export default function Page() {
  return <HomePage />;
}
