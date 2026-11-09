'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowRight,
  LogOut,
  Heart,
  GraduationCap,
  Package,
  UserRound,
  LoaderCircle,
  Building2,
} from 'lucide-react';
import { useStore, useResource, api } from './store-context';
import {
  PageIntro,
  Loading,
  ErrorState,
  EmptyState,
  ButtonLink,
  FormField,
  StatusBadge,
} from './ui';
import type { Order } from '@/lib/store-types';
export function AccountPage() {
  const { t, market, href, user, authLoading, refreshUser, notify, money } = useStore();
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const params = useSearchParams(),
    router = useRouter();
  const orders = useResource<{ items: Order[] }>(user ? '/api/orders' : null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      await api(`/api/auth/${register ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify({
          name: f.get('name'),
          email: f.get('email'),
          password: f.get('password'),
          market,
        }),
      });
      await refreshUser();
      notify(register ? t.registered : t.signedIn);
      const next = params.get('next');
      if (next && next.startsWith(`/${market}/`) && !next.includes('//')) router.push(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    try {
      await api('/api/auth/logout', { method: 'POST', body: '{}' });
      await refreshUser();
      notify(t.signedOut);
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy(false);
    }
  }
  if (authLoading)
    return (
      <div className="store-section">
        <Loading />
      </div>
    );
  if (!user)
    return (
      <div className="account-layout">
        <div className="account-art">
          <span className="eyebrow">{t.worldLabel}</span>
          <h1>{t.welcome}</h1>
          <p>{t.welcomeDescription}</p>
          <div className="account-art-circle" aria-hidden="true">
            <span>ISB</span>
          </div>
          <span className="account-art-note">{t.heroCaption}</span>
        </div>
        <div className="account-form-wrap">
          <form className="store-form" onSubmit={submit}>
            <p className="eyebrow">{t.account}</p>
            <h2>{register ? t.register : t.login}</h2>
            {register && (
              <FormField label={t.fullName}>
                <input name="name" autoComplete="name" required maxLength={120} />
              </FormField>
            )}
            <FormField label={t.email}>
              <input name="email" type="email" autoComplete="email" required />
            </FormField>
            <FormField label={t.password}>
              <input
                aria-label={t.password}
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 10 : 1}
                required
              />
              {register && <small>{t.passwordHint}</small>}
            </FormField>
            {error && <ErrorState message={error} />}
            <button className="store-button" disabled={busy}>
              {busy ? <LoaderCircle size={18} className="spin" /> : null}
              {register ? t.register : t.login}
              <ArrowRight size={17} />
            </button>
            <p className="auth-toggle">
              {register ? t.hasAccount : t.noAccount}{' '}
              <button
                type="button"
                onClick={() => {
                  setRegister(!register);
                  setError('');
                }}
              >
                {register ? t.login : t.register}
              </button>
            </p>
            <p className="form-help">{t.demoNote}</p>
          </form>
        </div>
      </div>
    );
  return (
    <div className="store-section">
      <div className="account-heading">
        <PageIntro eyebrow={t.account} title={user.name} description={user.email} />
        <button className="text-button" disabled={busy} onClick={logout}>
          <LogOut size={17} />
          {t.logout}
        </button>
      </div>
      <div className="account-shortcuts">
        {[
          { path: '/learn', Icon: GraduationCap, title: t.learn },
          { path: '/favorites', Icon: Heart, title: t.favorites },
          { path: '/distributors', Icon: Building2, title: t.b2bAccount },
        ].map(({ path, Icon, title }) => (
          <Link prefetch={false} href={href(path)} key={path}>
            <Icon size={25} strokeWidth={1.3} />
            <span>{title}</span>
            <ArrowRight size={19} />
          </Link>
        ))}
        {[
          'superadmin',
          'regional_admin',
          'catalog_manager',
          'order_manager',
          'warehouse',
          'academy_manager',
          'instructor',
          'sales_support',
        ].includes(user.role) && (
          <Link prefetch={false} href="/admin">
            <UserRound size={25} />
            <span>{t.admin}</span>
            <ArrowRight size={19} />
          </Link>
        )}
      </div>
      <div className="section-heading">
        <h2>{t.orders}</h2>
      </div>
      {orders.loading ? (
        <Loading />
      ) : orders.error ? (
        <ErrorState message={orders.error} retry={orders.reload} />
      ) : !orders.data?.items.length ? (
        <EmptyState title={t.noOrders}>
          <ButtonLink href={href('/shop')}>{t.exploreShop}</ButtonLink>
        </EmptyState>
      ) : (
        <div className="order-list">
          {orders.data.items.map((order) => (
            <details className="order-card" key={order.id}>
              <summary>
                <div>
                  <strong>{order.number}</strong>
                  <span>
                    {new Intl.DateTimeFormat(market === 'us' ? 'en-US' : 'es', {
                      dateStyle: 'medium',
                    }).format(new Date(order.createdAt))}{' '}
                    · {order.market.toUpperCase()}
                  </span>
                </div>
                <StatusBadge status={order.status} />
                <strong>{money(order.totalMinor, order.currency)}</strong>
                <ArrowRight size={18} />
              </summary>
              <div className="order-expanded">
                {order.items?.map((item, index) => (
                  <div key={index}>
                    <span>
                      {item.name} {item.variantName} × {item.quantity}
                    </span>
                    <span>{money(item.priceMinor * item.quantity, order.currency)}</span>
                  </div>
                ))}
                <p>{t.checkoutDemo}</p>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
