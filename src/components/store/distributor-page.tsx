'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2, BookOpen, Package, LoaderCircle, CheckCircle2 } from 'lucide-react';
import { useStore, useResource, api } from './store-context';
import { PageIntro, FormField, ErrorState, ButtonLink, StatusBadge, Loading } from './ui';
import type { DistributorApplication } from '@/lib/store-types';
export function DistributorPage() {
  const { t, market, href, user, authLoading, notify } = useStore();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false);
  const resource = useResource<{
    application: DistributorApplication | null;
    account: { status?: string; tier?: string; active?: boolean; minOrderQuantity?: number } | null;
  }>(user ? `/api/distributors/me?market=${market}` : null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      await api('/api/distributors/apply', {
        method: 'POST',
        body: JSON.stringify({
          market,
          businessName: f.get('businessName'),
          name: f.get('name'),
          email: user?.email,
          phone: f.get('phone'),
          message: f.get('message'),
        }),
      });
      setSent(true);
      notify(t.applicationSent);
      resource.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  const approved =
    resource.data?.application?.status === 'approved' || resource.data?.account?.active === true;
  return (
    <div className="store-section distributor-page">
      <div className="distributor-intro">
        <PageIntro
          eyebrow={t.b2bEyebrow}
          title={t.distributorTitle}
          description={t.distributorDescription}
        />
        <div className="distributor-art">
          <span>
            ISB
            <br />
            <i>{t.partnersWord}</i>
          </span>
          <div />
          <small>{t.community}</small>
        </div>
      </div>
      <div className="distributor-benefits">
        {[
          { Icon: Package, title: t.b2bBenefit1, text: t.b2bBenefit1Text },
          { Icon: Building2, title: t.b2bBenefit2, text: t.b2bBenefit2Text },
          { Icon: BookOpen, title: t.b2bBenefit3, text: t.b2bBenefit3Text },
        ].map(({ Icon, title, text }) => (
          <div key={title}>
            <Icon size={29} strokeWidth={1.2} />
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <div className="distributor-form-area">
        <div>
          <p className="eyebrow">{t.professionalLabel}</p>
          <h2>{t.b2bBenefitsTitle}</h2>
          <p>{t.distributorDescription}</p>
          <Link prefetch={false} className="text-link" href={href('/contact')}>
            {t.contact}
            <ArrowRight size={17} />
          </Link>
        </div>
        {authLoading || resource.loading ? (
          <Loading />
        ) : !user ? (
          <div className="access-card">
            <Building2 size={37} strokeWidth={1.2} />
            <h3>{t.b2bApplication}</h3>
            <p>{t.b2bLogin}</p>
            <ButtonLink href={href(`/account?next=${encodeURIComponent(href('/distributors'))}`)}>
              {t.login}
            </ButtonLink>
          </div>
        ) : resource.error ? (
          <ErrorState message={resource.error} retry={resource.reload} />
        ) : resource.data?.application || approved || sent ? (
          <div className="access-card">
            <CheckCircle2 size={38} strokeWidth={1.2} />
            <p className="eyebrow">{t.applicationStatus}</p>
            <h3>{resource.data?.application?.businessName || user.name}</h3>
            <StatusBadge status={resource.data?.application?.status || 'pending'} />
            <p>{approved ? t.b2bBenefit1Text : t.b2bPending}</p>
            {approved && (
              <ButtonLink href={href('/distributors/catalog')}>{t.b2bCatalog}</ButtonLink>
            )}
          </div>
        ) : (
          <form className="store-form panel-form" onSubmit={submit}>
            <h3>{t.b2bApplication}</h3>
            <FormField label={t.businessName}>
              <input name="businessName" required maxLength={180} />
            </FormField>
            <div className="form-grid">
              <FormField label={t.fullName}>
                <input name="name" defaultValue={user.name} autoComplete="name" required />
              </FormField>
              <FormField label={t.email}>
                <input type="email" name="email" value={user.email} readOnly />
              </FormField>
            </div>
            <FormField label={t.phone}>
              <input type="tel" name="phone" autoComplete="tel" required />
            </FormField>
            <FormField label={t.message}>
              <textarea name="message" rows={4} required minLength={10} maxLength={3000} />
            </FormField>
            {error && <ErrorState message={error} />}
            <button className="store-button" disabled={busy}>
              {busy ? <LoaderCircle size={17} className="spin" /> : <ArrowRight size={17} />}{' '}
              {t.submitApplication}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
