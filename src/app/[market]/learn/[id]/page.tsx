import { LearnPage } from '@/components/store/learn-page';
import { storeMetadata } from '@/components/store/metadata';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string; id: string }>;
}) {
  const { market, id } = await params;
  return {
    ...storeMetadata(market, `learn/${id}`, 'learn', 'learningDescription'),
    robots: { index: false, follow: false },
  };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LearnPage enrollmentId={id} />;
}
