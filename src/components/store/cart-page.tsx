'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Minus, Plus, Trash2, ArrowRight, ShoppingBag, LoaderCircle } from 'lucide-react';
import { useStore, useResource, api } from './store-context';
import { PageIntro, Loading, ErrorState, EmptyState, ButtonLink, ProductImage } from './ui';
import type { Cart } from '@/lib/store-types';
export function CartPage() {
  const { market, t, href, money, refreshCart, notify } = useStore();
  const resource = useResource<{ cart: Cart }>(`/api/cart?market=${market}`);
  const [busy, setBusy] = useState('');
  async function update(variantId: string, quantity: number) {
    setBusy(variantId);
    try {
      const data = await api<{ cart: Cart }>('/api/cart', {
        method: 'PATCH',
        body: JSON.stringify({ market, variantId, quantity }),
      });
      resource.setData(data);
      await refreshCart();
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy('');
    }
  }
  if (resource.loading)
    return (
      <div className="store-section">
        <Loading />
      </div>
    );
  if (resource.error)
    return (
      <div className="store-section">
        <ErrorState message={resource.error} retry={resource.reload} />
      </div>
    );
  const cart = resource.data?.cart;
  return (
    <div className="store-section">
      <PageIntro eyebrow={t.cart} title={t.bagTitle} />
      {!cart?.items.length ? (
        <EmptyState title={t.bagEmpty}>
          <ButtonLink href={href('/shop')}>{t.continueShopping}</ButtonLink>
        </EmptyState>
      ) : (
        <div className="commerce-grid">
          <div className="cart-list">
            {cart.items.map((item) => (
              <article className="cart-item" key={item.variantId}>
                <div className="cart-item-image">
                  <ProductImage src={item.image} alt={item.name} sizes="110px" />
                </div>
                <div className="cart-item-details">
                  <h2>{item.name}</h2>
                  <p>{item.variantName}</p>
                  <span>{money(item.priceMinor, cart.currency)}</span>
                  <div className="cart-item-controls">
                    <div className="quantity-control">
                      <button
                        disabled={busy !== ''}
                        onClick={() => update(item.variantId, item.quantity - 1)}
                        aria-label={`− ${t.quantity}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        disabled={busy !== '' || item.quantity >= item.stock}
                        onClick={() => update(item.variantId, item.quantity + 1)}
                        aria-label={`+ ${t.quantity}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button
                      className="icon-button"
                      disabled={busy !== ''}
                      onClick={() => update(item.variantId, 0)}
                      aria-label={`${t.remove}: ${item.name}`}
                    >
                      {busy === item.variantId ? (
                        <LoaderCircle className="spin" size={16} />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                </div>
                <strong className="cart-line-total">
                  {money(item.priceMinor * item.quantity, cart.currency)}
                </strong>
              </article>
            ))}
            <Link prefetch={false} className="text-link" href={href('/shop')}>
              {t.continueShopping}
              <ArrowRight size={17} />
            </Link>
          </div>
          <aside className="order-summary">
            <p className="eyebrow">{t.orderSummary}</p>
            {cart.pricingMode === 'wholesale' && (
              <div className="wholesale-notice">
                <strong>{t.wholesalePricing}</strong>
                <span>
                  {t.minimumOrder}: {cart.minOrderQuantity || 6} {t.units}
                </span>
              </div>
            )}
            <div className="summary-line">
              <span>{t.subtotal}</span>
              <strong>{money(cart.subtotalMinor, cart.currency)}</strong>
            </div>
            <p>{t.bagNote}</p>
            <Link prefetch={false} href={href('/checkout')} className="store-button">
              {t.checkout}
              <ArrowRight size={18} />
            </Link>
            <div className="demo-note">
              <ShoppingBag size={19} />
              <span>{t.checkoutDemo}</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
