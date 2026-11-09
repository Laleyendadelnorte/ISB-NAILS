'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Heart,
  Minus,
  Plus,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  LoaderCircle,
  Package,
  ChevronDown,
} from 'lucide-react';
import { useStore, useResource } from './store-context';
import { Loading, ErrorState, ProductImage, CheckNote } from './ui';
import type { Product } from '@/lib/store-types';
import { categoryName } from '@/lib/i18n';
export function ProductPage({ slug }: { slug: string }) {
  const { market, t, href, money, addItem, favoriteIds, toggleFavorite, notify, cart } = useStore();
  const resource = useResource<{ product: Product }>(
    `/api/products/${encodeURIComponent(slug)}?market=${market}`,
  );
  const [variantId, setVariantId] = useState(''),
    [quantity, setQuantity] = useState(1),
    [imageIndex, setImageIndex] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (resource.data) {
      setVariantId(
        resource.data.product.variants?.find((v) => v.stock > 0)?.id ||
          resource.data.product.variants?.[0]?.id ||
          '',
      );
      setQuantity(1);
      setImageIndex(0);
    }
  }, [resource.data]);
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
  const p = resource.data.product,
    v = p.variants.find((item) => item.id === variantId),
    images = p.images?.length ? p.images : [p.image],
    favorite = favoriteIds.includes(p.id);
  async function add() {
    if (!v) return;
    setBusy(true);
    try {
      await addItem(v.id, quantity);
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="store-section product-page">
      <Link prefetch={false} className="text-link breadcrumb" href={href('/shop')}>
        <ArrowLeft size={15} />
        {t.backShop}
      </Link>
      <div className="product-detail-grid">
        <div className="product-gallery">
          <div className="product-main-image">
            <ProductImage
              src={images[imageIndex]}
              alt={p.name}
              priority
              sizes="(max-width: 768px) 90vw, 45vw"
            />
            {p.featured && <span className="product-tag">{t.featured}</span>}
          </div>
          {images.length > 1 && (
            <div className="product-thumbnails">
              {images.map((src, i) => (
                <button
                  key={`${src}${i}`}
                  className={imageIndex === i ? 'active' : ''}
                  onClick={() => setImageIndex(i)}
                  aria-label={`${p.name} ${i + 1}`}
                  aria-pressed={imageIndex === i}
                >
                  <ProductImage src={src} alt={`${p.name} ${i + 1}`} sizes="80px" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="product-detail-copy">
          <p className="eyebrow">{categoryName(p.category, market)}</p>
          <h1>{p.name}</h1>
          <p className="detail-price">
            {money(v?.priceMinor ?? p.priceMinor, p.currency)} <span>{p.currency}</span>
          </p>
          <p className="product-description">{p.description}</p>
          {cart?.pricingMode === 'wholesale' && (
            <div className="wholesale-notice">
              <p>{t.wholesaleCart}</p>
              <Link prefetch={false} className="text-link" href={href('/distributors/catalog')}>
                {t.b2bCatalog}
              </Link>
            </div>
          )}
          <div className="variant-picker">
            <label htmlFor="product-variant">{t.variant}</label>
            <select
              id="product-variant"
              value={variantId}
              onChange={(e) => {
                setVariantId(e.target.value);
                setQuantity(1);
              }}
            >
              {p.variants.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.stock <= 0 ? ` — ${t.outOfStock}` : ''}
                </option>
              ))}
            </select>
            {v && (
              <span className="sku">
                {t.sku}: {v.sku}
              </span>
            )}
          </div>
          <p className={`availability ${v?.stock ? '' : 'sold-out'}`}>
            <span />
            {v && v.stock > 0 ? t.inStock : t.outOfStock}
          </p>
          <div className="product-purchase">
            <div className="quantity-control">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                aria-label={`− ${t.quantity}`}
              >
                <Minus size={15} />
              </button>
              <input
                type="number"
                min="1"
                max={v?.stock || 1}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, Math.min(v?.stock || 1, parseInt(e.target.value) || 1)))
                }
                aria-label={t.quantity}
              />
              <button
                onClick={() => setQuantity(Math.min(v?.stock || 1, quantity + 1))}
                disabled={quantity >= (v?.stock || 1)}
                aria-label={`+ ${t.quantity}`}
              >
                <Plus size={15} />
              </button>
            </div>
            <button className="store-button" onClick={add} disabled={busy || !v || v.stock < 1}>
              {busy ? <LoaderCircle size={17} className="spin" /> : <ShoppingBag size={17} />}{' '}
              {busy ? t.adding : t.addToCart}
            </button>
          </div>
          <button
            className="wishlist-detail text-button"
            onClick={() => toggleFavorite(p.id).catch((e) => notify(e.message, true))}
          >
            <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
            {favorite ? t.removeFavorite : t.save}
          </button>
          <div className="detail-accordions">
            <details open>
              <summary>
                {t.details}
                <Plus size={17} />
              </summary>
              <p>{p.description}</p>
              <p>{t.professionalNote}</p>
            </details>
            <details>
              <summary>
                {t.delivery}
                <Plus size={17} />
              </summary>
              <p>{t.deliveryNote}</p>
            </details>
          </div>
          <CheckNote>{t.demoNote}</CheckNote>
        </div>
      </div>
    </div>
  );
}
