import { CoursePage } from '@/components/store/academy-page';
import { storeMetadata, safeJsonLd } from '@/components/store/metadata';
import { courses } from '@/lib/server/academy';
import { notFound } from 'next/navigation';
import { isMarket } from '@/lib/i18n';
import { cache } from 'react';
const readCourse = cache(async (market: string, slug: string) => {
  if (!isMarket(market)) return null;
  return (await courses(market, slug))[0] ?? null;
});
type Props = { params: Promise<{ market: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { market, slug } = await params;
  const course = await readCourse(market, slug);
  if (!course) notFound();
  const base = storeMetadata(market, `academy/${slug}`, 'academy', 'academyPageDescription');
  return course
    ? {
        ...base,
        title: course.title,
        description: course.description,
        openGraph: { ...base.openGraph, title: course.title, description: course.description },
      }
    : base;
}
export default async function Page({ params }: Props) {
  const { market, slug } = await params;
  const course = await readCourse(market, slug);
  if (!course) notFound();
  return (
    <>
      {course && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd({
              '@context': 'https://schema.org',
              '@type': 'Course',
              name: course.title,
              description: course.description,
              provider: { '@type': 'Organization', name: 'ISB Nails Academy' },
            }),
          }}
        />
      )}
      <CoursePage slug={slug} />
    </>
  );
}
