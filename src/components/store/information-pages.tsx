'use client';
import { useState, type FormEvent } from 'react';
import {
  Flower2,
  Palette,
  GraduationCap,
  Users,
  ArrowRight,
  LoaderCircle,
  Globe2,
  CheckCircle2,
} from 'lucide-react';
import { marketInfo } from '@/lib/i18n';
import { useStore, api } from './store-context';
import { PageIntro, ButtonLink, FormField, ErrorState } from './ui';
export function AboutPage() {
  const { t, href } = useStore();
  return (
    <>
      <section className="about-hero store-section">
        <div>
          <PageIntro
            eyebrow={t.aboutEyebrow}
            title={t.aboutTitle}
            description={t.aboutDescription}
          />
          <p className="about-body">{t.aboutBody}</p>
          <ButtonLink href={href('/shop')}>{t.exploreShop}</ButtonLink>
        </div>
        <div className="about-art">
          <Flower2 size={190} strokeWidth={0.5} />
          <span>
            {t.artOfYou}
            <br />
            <i>{t.artOfYouItalic}</i>
          </span>
          <small>ISB NAILS</small>
        </div>
      </section>
      <section className="store-section about-values">
        <p className="eyebrow">{t.heroCaption}</p>
        <h2>{t.aboutValues}</h2>
        <div>
          {[
            { Icon: Palette, title: t.aboutValue1, text: t.aboutValue1Text },
            { Icon: GraduationCap, title: t.aboutValue2, text: t.aboutValue2Text },
            { Icon: Users, title: t.aboutValue3, text: t.aboutValue3Text },
          ].map(({ Icon, title, text }) => (
            <article key={title}>
              <Icon size={34} strokeWidth={1.1} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
export function ContactPage() {
  const { t, market } = useStore();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      await api('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: f.get('name'),
          email: f.get('email'),
          market,
          message: f.get('message'),
          consent: true,
        }),
      });
      setDone(true);
      form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="store-section contact-page">
      <div>
        <PageIntro eyebrow={t.contact} title={t.contactTitle} description={t.contactDescription} />
        <div className="contact-market">
          <Globe2 size={25} strokeWidth={1.2} />
          <div>
            <span>{t.contactMarket}</span>
            <strong>{marketInfo[market].name}</strong>
          </div>
        </div>
        <p className="contact-help">{t.contactHelp}</p>
      </div>
      <form className="store-form panel-form" onSubmit={submit}>
        <FormField label={t.contactName}>
          <input name="name" autoComplete="name" required maxLength={120} />
        </FormField>
        <FormField label={t.email}>
          <input name="email" type="email" autoComplete="email" required />
        </FormField>
        <FormField label={t.contactMessage}>
          <textarea name="message" rows={6} required minLength={10} maxLength={5000} />
        </FormField>
        <label className="checkbox-field">
          <input type="checkbox" name="consent" required />
          <span>{t.contactConsent}</span>
        </label>
        {error && <ErrorState message={error} />}{' '}
        {done && (
          <p className="form-success" role="status">
            <CheckCircle2 size={20} />
            {t.contactSuccess}
          </p>
        )}
        <button className="store-button" disabled={busy}>
          {busy ? <LoaderCircle size={17} className="spin" /> : <ArrowRight size={17} />}{' '}
          {t.sendMessage}
        </button>
      </form>
    </div>
  );
}
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useStore();
  return (
    <div className="store-section legal-page">
      <PageIntro eyebrow={t.demo} title={kind === 'privacy' ? t.privacyTitle : t.termsTitle} />
      <p>{kind === 'privacy' ? t.privacyBody : t.termsBody}</p>
    </div>
  );
}
