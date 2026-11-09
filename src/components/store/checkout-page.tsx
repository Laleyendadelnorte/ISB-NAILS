'use client';
import { useRef, useState, type FormEvent } from 'react';
import { Check, ArrowRight, LoaderCircle, ShieldCheck } from 'lucide-react';
import { marketInfo } from '@/lib/i18n';
import { useStore, useResource, api } from './store-context';
import {
  PageIntro,
  Loading,
  ErrorState,
  EmptyState,
  ButtonLink,
  FormField,
  ProductImage,
} from './ui';
import type { Cart, Order, Market } from '@/lib/store-types';
export function CheckoutPage() {
  const { market, t, href, money, user, refreshCart } = useStore();
  const cartResource = useResource<{ cart: Cart }>(`/api/cart?market=${market}`),
    markets = useResource<{ items: Market[] }>('/api/markets');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [order, setOrder] = useState<Order | null>(null);
  const key = useRef('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    if (!key.current) key.current = crypto.randomUUID();
    try {
      const result = await api<{ order: Order }>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          market,
          name: f.get('name'),
          email: f.get('email'),
          address: {
            line1: f.get('line1'),
            city: f.get('city'),
            postalCode: f.get('postalCode'),
            country: market.toUpperCase(),
          },
          coupon: f.get('coupon') || undefined,
          idempotencyKey: key.current,
        }),
      });
      setOrder(result.order);
      await refreshCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  if (order)
    return (
      <div className="store-section confirmation-page">
        <span className="success-symbol">
          <Check size={35} strokeWidth={1.5} />
        </span>
        <PageIntro
          eyebrow={t.demo}
          title={t.orderSuccess}
          description={t.orderSuccessDescription}
        />
        <div className="confirmation-details">
          <span>{t.orderNumber}</span>
          <strong>{order.number}</strong>
          <span>{t.total}</span>
          <strong>{money(order.totalMinor, order.currency)}</strong>
        </div>
        <div className="button-row">
          <ButtonLink href={href('/shop')}>{t.continueShopping}</ButtonLink>
          {user && (
            <ButtonLink secondary href={href('/account')}>
              {t.viewOrders}
            </ButtonLink>
          )}
        </div>
      </div>
    );
  if (cartResource.loading)
    return (
      <div className="store-section">
        <Loading />
      </div>
    );
  if (cartResource.error)
    return (
      <div className="store-section">
        <ErrorState message={cartResource.error} retry={cartResource.reload} />
      </div>
    );
  const cart = cartResource.data?.cart;
  if (!cart?.items.length)
    return (
      <div className="store-section">
        <EmptyState title={t.bagEmpty}>
          <ButtonLink href={href('/shop')}>{t.exploreShop}</ButtonLink>
        </EmptyState>
      </div>
    );
  const config = markets.data?.items.find((m) => m.code === market);
  const tax = config ? Math.round((cart.subtotalMinor * config.taxBps) / 10000) : 0;
  const estimated = cart.subtotalMinor + (config?.shippingMinor || 0) + tax;
  return (
    <div className="store-section">
      <PageIntro eyebrow={t.checkout} title={t.checkoutTitle} />
      <div className="checkout-alert">
        <ShieldCheck size={23} />
        <p>{t.checkoutDemo}</p>
      </div>
      <div className="commerce-grid">
        <form className="store-form checkout-form" onSubmit={submit}>
          <h2>{t.yourDetails}</h2>
          <div className="form-grid">
            <FormField label={t.fullName}>
              <input name="name" autoComplete="name" required defaultValue={user?.name || ''} />
            </FormField>
            <FormField label={t.email}>
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={user?.email || ''}
              />
            </FormField>
          </div>
          <FormField label={t.address}>
            <input name="line1" autoComplete="street-address" required />
          </FormField>
          <div className="form-grid">
            <FormField label={t.city}>
              <input name="city" autoComplete="address-level2" required />
            </FormField>
            <FormField label={t.postalCode}>
              <input name="postalCode" autoComplete="postal-code" required />
            </FormField>
          </div>
          <FormField label={t.countryLabel}>
            <input value={marketInfo[market].name} readOnly aria-readonly="true" />
          </FormField>
          <FormField label={t.coupon}>
            <input name="coupon" placeholder={t.couponPlaceholder} autoComplete="off" />
          </FormField>
          {error && <ErrorState message={error} />}
          <button className="store-button" disabled={busy}>
            {busy ? <LoaderCircle size={18} className="spin" /> : <ShieldCheck size={18} />}{' '}
            {busy ? t.placingOrder : t.placeOrder}
          </button>
        </form>
        <aside className="order-summary checkout-summary">
          <p className="eyebrow">{t.orderSummary}</p>
          <div className="checkout-items">
            {cart.items.map((item) => (
              <div className="checkout-item" key={item.variantId}>
                <ProductImage src={item.image} alt={item.name} sizes="64px" />
                <div>
                  <strong>{item.name}</strong>
                  <span>
                    {item.variantName} × {item.quantity}
                  </span>
                </div>
                <span>{money(item.priceMinor * item.quantity, cart.currency)}</span>
              </div>
            ))}
          </div>
          <div className="summary-line">
            <span>{t.subtotal}</span>
            <span>{money(cart.subtotalMinor, cart.currency)}</span>
          </div>
          <div className="summary-line">
            <span>{t.shipping}</span>
            <span>{config ? money(config.shippingMinor, cart.currency) : '—'}</span>
          </div>
          <div className="summary-line">
            <span>{t.tax}</span>
            <span>{config ? money(tax, cart.currency) : '—'}</span>
          </div>
          <div className="summary-line summary-total">
            <strong>{t.total}</strong>
            <strong>{config ? money(estimated, cart.currency) : '—'}</strong>
          </div>
          <p>{t.serverTotal}</p>
        </aside>
      </div>
    </div>
  );
}
