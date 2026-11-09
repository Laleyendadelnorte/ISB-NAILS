'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Clock,
  GraduationCap,
  MonitorPlay,
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  LoaderCircle,
  BookOpen,
} from 'lucide-react';
import { useStore, useResource, api } from './store-context';
import { PageIntro, Loading, ErrorState, EmptyState, CourseCard, ButtonLink } from './ui';
import type { Course, Enrollment } from '@/lib/store-types';
export function AcademyPage() {
  const { market, t } = useStore();
  const resource = useResource<{ items: Course[] }>(`/api/courses?market=${market}`);
  return (
    <div className="store-section academy-page">
      <PageIntro
        eyebrow={t.academyEyebrow}
        title={t.academyPageTitle}
        description={t.academyPageDescription}
      />
      <div className="academy-page-ribbon">
        <span>01 / {t.education}</span>
        <span>02 / {t.community}</span>
        <span>03 / {t.academyCardNote}</span>
      </div>
      {resource.loading ? (
        <Loading cards={3} />
      ) : resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : resource.data?.items.length ? (
        <div className="course-grid">
          {resource.data.items.map((course, index) => (
            <CourseCard key={course.id} course={course} index={index} />
          ))}
        </div>
      ) : (
        <EmptyState title={t.courseEmpty} />
      )}
    </div>
  );
}
export function CoursePage({ slug }: { slug: string }) {
  const { market, t, href, money, user, notify } = useStore();
  const router = useRouter();
  const resource = useResource<{ course: Course }>(
    `/api/courses/${encodeURIComponent(slug)}?market=${market}`,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  if (resource.loading)
    return (
      <div className="store-section">
        <Loading />
      </div>
    );
  if (resource.error || !resource.data)
    return (
      <div className="store-section">
        <ErrorState message={resource.error} retry={resource.reload} />
      </div>
    );
  const course = resource.data.course;
  async function enroll() {
    setBusy(true);
    setError('');
    try {
      const result = await api<{ enrollment: Enrollment }>('/api/enrollments', {
        method: 'POST',
        body: JSON.stringify({ courseId: course.id, market }),
      });
      notify(t.enrolled);
      router.push(href(`/learn/${result.enrollment.id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="store-section course-detail">
      <Link prefetch={false} className="text-link breadcrumb" href={href('/academy')}>
        <ArrowLeft size={15} />
        {t.academy}
      </Link>
      <div className="course-detail-layout">
        <div>
          <PageIntro
            eyebrow={t.academyEyebrow}
            title={course.title}
            description={course.description}
          />
          <div className="course-specs">
            {[
              { Icon: Clock, label: t.duration, value: course.duration },
              { Icon: GraduationCap, label: t.level, value: course.level },
              { Icon: MonitorPlay, label: t.modality, value: course.modality },
            ].map(({ Icon, label, value }) => (
              <div key={label}>
                <Icon size={22} strokeWidth={1.3} />
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="curriculum">
            <h2>{t.curriculum}</h2>
            {course.modules?.map((module, index) => (
              <details key={module.id} open={index === 0}>
                <summary>
                  <span className="module-number">{String(index + 1).padStart(2, '0')}</span>
                  <strong>{module.title}</strong>
                  <Plus size={18} />
                </summary>
                <ul>
                  {module.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      <BookOpen size={16} />
                      {lesson.title}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </div>
        <aside className="course-enroll-card">
          <div className="course-art tone-1">
            <span className="course-art-label">
              ISB
              <br />
              ACADEMY
            </span>
            <div className="course-art-orbit" />
            <span className="course-art-number">✧</span>
          </div>
          <div className="enroll-content">
            <p className="eyebrow">{t.demo}</p>
            <strong className="enroll-price">{money(course.priceMinor, course.currency)}</strong>
            <p>{t.enrollNote}</p>
            {error && <ErrorState message={error} />}{' '}
            {user ? (
              <button className="store-button" onClick={enroll} disabled={busy}>
                {busy ? <LoaderCircle size={17} className="spin" /> : <GraduationCap size={18} />}{' '}
                {t.enroll}
              </button>
            ) : (
              <ButtonLink
                href={href(`/account?next=${encodeURIComponent(href(`/academy/${slug}`))}`)}
              >
                {t.signInToEnroll}
              </ButtonLink>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
