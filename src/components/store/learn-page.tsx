'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Play,
  ArrowLeft,
  ArrowRight,
  Award,
  LoaderCircle,
  BookOpen,
  Printer,
} from 'lucide-react';
import { useStore, useResource, api } from './store-context';
import { PageIntro, Loading, ErrorState, EmptyState, ButtonLink } from './ui';
import type { Enrollment, Certificate } from '@/lib/store-types';
export function LearnPage({ enrollmentId }: { enrollmentId?: string }) {
  const { t, href, user, authLoading, notify } = useStore();
  const resource = useResource<{ items: Enrollment[] }>(user ? '/api/learn' : null);
  const [selectedLesson, setSelectedLesson] = useState(''),
    [busy, setBusy] = useState(false);
  const enrollment = resource.data?.items.find((e) => e.id === enrollmentId);
  const current =
    enrollment?.lessons.find((l) => l.id === selectedLesson) ||
    enrollment?.lessons.find((l) => !l.completed) ||
    enrollment?.lessons[0];
  useEffect(() => {
    setSelectedLesson('');
  }, [enrollmentId]);
  async function complete() {
    if (!enrollment || !current) return;
    setBusy(true);
    try {
      const result = await api<{ enrollment: Enrollment }>('/api/learn/progress', {
        method: 'POST',
        body: JSON.stringify({ enrollmentId: enrollment.id, lessonId: current.id }),
      });
      resource.setData((previous) =>
        previous
          ? { items: previous.items.map((e) => (e.id === enrollment.id ? result.enrollment : e)) }
          : previous,
      );
      notify(t.completed);
      const next = result.enrollment.lessons.find((l) => !l.completed);
      if (next) setSelectedLesson(next.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy(false);
    }
  }
  if (authLoading || resource.loading)
    return (
      <div className="store-section">
        <Loading />
      </div>
    );
  if (!user)
    return (
      <div className="store-section">
        <PageIntro eyebrow={t.learn} title={t.learningTitle} />
        <EmptyState title={t.welcomeDescription}>
          <ButtonLink href={href(`/account?next=${encodeURIComponent(href('/learn'))}`)}>
            {t.login}
          </ButtonLink>
        </EmptyState>
      </div>
    );
  if (resource.error)
    return (
      <div className="store-section">
        <ErrorState message={resource.error} retry={resource.reload} />
      </div>
    );
  if (enrollmentId && enrollment)
    return (
      <div className="store-section learning-page">
        <Link prefetch={false} className="text-link breadcrumb" href={href('/learn')}>
          <ArrowLeft size={15} />
          {t.learn}
        </Link>
        <div className="learning-header">
          <div>
            <p className="eyebrow">ISB ACADEMY</p>
            <h1>{enrollment.courseTitle}</h1>
          </div>
          <div className="learning-progress">
            <span>
              {t.progress} <strong>{enrollment.progress}%</strong>
            </span>
            <progress max="100" value={enrollment.progress} aria-label={t.progress} />
          </div>
        </div>
        {enrollment.expired && (
          <div className="checkout-alert">
            <p>{t.accessExpired}</p>
            <Link prefetch={false} className="text-link" href={href('/contact')}>
              {t.contact}
            </Link>
          </div>
        )}
        <div className="learning-layout">
          <aside className="lesson-sidebar">
            <h2>{t.curriculum}</h2>
            {enrollment.lessons.map((lesson, index) => (
              <button
                key={lesson.id}
                className={`lesson-button ${current?.id === lesson.id ? 'active' : ''}`}
                onClick={() => setSelectedLesson(lesson.id)}
              >
                {lesson.completed ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <span className="lesson-index">{String(index + 1).padStart(2, '0')}</span>
                )}
                <span>{lesson.title}</span>
                {current?.id === lesson.id && <Play size={13} />}
              </button>
            ))}
            {enrollment.certificateId && (
              <Link
                prefetch={false}
                className="certificate-link"
                href={href(`/certificates/${enrollment.certificateId}`)}
              >
                <Award size={20} />
                {t.viewCertificate}
                <ArrowRight size={16} />
              </Link>
            )}
          </aside>
          <article className="lesson-content">
            {current ? (
              <>
                <p className="eyebrow">
                  {t.lesson} {enrollment.lessons.indexOf(current) + 1} / {enrollment.lessons.length}
                </p>
                <h2>{current.title}</h2>
                <div className="lesson-reading">
                  {current.content
                    .split('\n')
                    .filter(Boolean)
                    .map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                </div>
                <div className="lesson-bottom">
                  <span className="demo-pill">{t.demo}</span>
                  <button
                    className={`store-button ${current.completed ? 'secondary' : ''}`}
                    disabled={busy || current.completed || enrollment.expired}
                    onClick={complete}
                  >
                    {busy ? <LoaderCircle size={17} className="spin" /> : <Check size={17} />}{' '}
                    {current.completed ? t.completed : t.completeLesson}
                  </button>
                </div>
              </>
            ) : (
              <EmptyState title={t.selectLesson} />
            )}
          </article>
        </div>
      </div>
    );
  return (
    <div className="store-section">
      <PageIntro eyebrow={t.learn} title={t.learningTitle} description={t.learningDescription} />
      {!resource.data?.items.length ? (
        <EmptyState title={t.noEnrollments}>
          <ButtonLink href={href('/academy')}>{t.exploreAcademy}</ButtonLink>
        </EmptyState>
      ) : (
        <div className="enrollment-grid">
          {resource.data.items.map((item, index) => (
            <article className="enrollment-card" key={item.id}>
              <div className={`course-art tone-${index % 3}`}>
                <span className="course-art-label">
                  ISB
                  <br />
                  ACADEMY
                </span>
                <div className="course-art-orbit" />
                <span className="course-art-number">0{index + 1}</span>
              </div>
              <div className="enrollment-body">
                <h2>{item.courseTitle}</h2>
                <div className="learning-progress">
                  <span>
                    {t.progress}
                    <strong>{item.progress}%</strong>
                  </span>
                  <progress max="100" value={item.progress} aria-label={t.progress} />
                </div>
                <ButtonLink href={href(`/learn/${item.id}`)}>{t.continueLearning}</ButtonLink>
                {item.certificateId && (
                  <Link
                    prefetch={false}
                    className="text-link"
                    href={href(`/certificates/${item.certificateId}`)}
                  >
                    <Award size={17} />
                    {t.viewCertificate}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
export function CertificatePage({ id }: { id: string }) {
  const { t } = useStore();
  const resource = useResource<{ certificate: Certificate }>(
    `/api/certificates/${encodeURIComponent(id)}`,
  );
  if (resource.loading) return <Loading />;
  if (resource.error || !resource.data)
    return (
      <div className="store-section">
        <ErrorState message={resource.error} retry={resource.reload} />
      </div>
    );
  const c = resource.data.certificate;
  return (
    <div className="store-section certificate-page">
      <article className="certificate-document">
        <p className="eyebrow">ISB NAILS · ACADEMY</p>
        <Award size={54} strokeWidth={1} />
        <h1>{t.certificate}</h1>
        <p>{t.awardedTo}</p>
        <h2>{c.studentName || c.name || '—'}</h2>
        <p>{t.completedCourse}</p>
        <h3>{c.courseTitle}</h3>
        <div className="certificate-divider" />
        <p className="certificate-disclaimer">{t.certificateDescription}</p>
        <small>
          {t.certificateId}: {c.id || id}
        </small>
      </article>
      <button className="store-button" onClick={() => window.print()}>
        <Printer size={17} />
        {t.print}
      </button>
    </div>
  );
}
