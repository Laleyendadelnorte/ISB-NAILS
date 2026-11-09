'use client';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight,
  ArrowRight,
  LoaderCircle,
  Heart,
  ShoppingBag,
  RefreshCw,
  PackageOpen,
  Check,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useStore } from './store-context';
import type { Product, Course } from '@/lib/store-types';
import { categoryName, localizeError, type CopyKey } from '@/lib/i18n';
export function ButtonLink({
  href,
  children,
  secondary = false,
  className = '',
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
  className?: string;
}) {
  return (
    <Link
      prefetch={false}
      className={`store-button ${secondary ? 'secondary' : ''} ${className}`}
      href={href}
    >
      {children}
      <ArrowUpRight size={17} />
    </Link>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="page-intro">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
export function Loading({ cards = 0 }: { cards?: number }) {
  const { t } = useStore();
  return cards ? (
    <div className="product-grid" aria-label={t.loading} aria-busy="true">
      {Array.from({ length: cards }, (_, i) => (
        <div className="skeleton-card" key={i}>
          <div />
          <span />
          <span />
        </div>
      ))}
    </div>
  ) : (
    <div className="loading-state" role="status">
      <LoaderCircle className="spin" size={22} />
      {t.loading}
    </div>
  );
}
export function ErrorState({ message, retry }: { message?: string; retry?: () => void }) {
  const { t, market } = useStore();
  return (
    <div className="error-state" role="alert">
      <p>{message ? localizeError(message, market) : t.error}</p>
      {retry && (
        <button className="text-button" onClick={retry}>
          <RefreshCw size={15} />
          {t.retry}
        </button>
      )}
    </div>
  );
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <PackageOpen size={38} strokeWidth={1} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function ProductImage({
  src,
  alt,
  className = '',
  priority = false,
  sizes = '(max-width: 600px) 45vw, (max-width: 1024px) 33vw, 25vw',
}: {
  src?: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <Image
      className={className}
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      width={640}
      height={640}
      sizes={sizes}
      onError={() => setFailed(true)}
    />
  ) : (
    <div className={`image-placeholder ${className}`} aria-label={alt}>
      <span>ISB</span>
      <small>NAILS</small>
    </div>
  );
}
export function ProductCard({ product }: { product: Product }) {
  const { t, market, href, money, favoriteIds, toggleFavorite, addItem, notify } = useStore();
  const [busy, setBusy] = useState(false);
  const favorite = favoriteIds.includes(product.id);
  const variant = product.variants?.find((v) => v.stock > 0);
  async function add() {
    if (!variant) return;
    setBusy(true);
    try {
      await addItem(variant.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="product-card">
      <div className="product-visual">
        <Link prefetch={false} href={href(`/product/${product.slug}`)} aria-label={product.name}>
          <ProductImage src={product.image} alt={product.name} />
        </Link>
        {product.featured && <span className="product-tag">{t.featured}</span>}
        <button
          className={`favorite-button ${favorite ? 'is-saved' : ''}`}
          aria-label={favorite ? t.removeFavorite : t.save}
          aria-pressed={favorite}
          onClick={() => toggleFavorite(product.id).catch((e) => notify(e.message, true))}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {product.stock <= 0 && <span className="stock-overlay">{t.outOfStock}</span>}
      </div>
      <div className="product-info">
        <p className="product-category">{categoryName(product.category, market)}</p>
        <h3>
          <Link prefetch={false} href={href(`/product/${product.slug}`)}>
            {product.name}
          </Link>
        </h3>
        <div className="product-bottom">
          <span>{money(product.priceMinor, product.currency)}</span>
          {product.variants?.length > 1 ? (
            <Link
              prefetch={false}
              className="add-circle"
              href={href(`/product/${product.slug}`)}
              aria-label={`${t.variant}: ${product.name}`}
            >
              <ArrowUpRight size={19} />
            </Link>
          ) : (
            <button
              className="add-circle"
              disabled={busy || !variant}
              onClick={add}
              aria-label={`${t.addToCart}: ${product.name}`}
            >
              {busy ? <LoaderCircle size={17} className="spin" /> : <span>+</span>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
export function CourseCard({ course, index = 0 }: { course: Course; index?: number }) {
  const { t, href, money } = useStore();
  return (
    <article className="course-card">
      <Link
        prefetch={false}
        href={href(`/academy/${course.slug}`)}
        className={`course-art tone-${index % 3}`}
      >
        <span className="course-art-label">
          ISB
          <br />
          ACADEMY
        </span>
        <div className="course-art-orbit" />
        <span className="course-art-number" aria-hidden="true">
          0{index + 1}
        </span>
        <ArrowUpRight size={26} />
      </Link>
      <div className="course-card-body">
        <div className="course-meta">
          <span>{course.level}</span>
          <span>{course.modality}</span>
        </div>
        <h3>
          <Link prefetch={false} href={href(`/academy/${course.slug}`)}>
            {course.title}
          </Link>
        </h3>
        <p>{course.description}</p>
        <div className="course-card-bottom">
          <span>{money(course.priceMinor, course.currency)}</span>
          <Link
            prefetch={false}
            href={href(`/academy/${course.slug}`)}
            aria-label={`${t.courseDetails}: ${course.title}`}
          >
            <ArrowRight size={20} />
          </Link>
        </div>
      </div>
    </article>
  );
}
export function StatusBadge({ status }: { status: string }) {
  const { t } = useStore();
  return <span className={`status-badge status-${status}`}>{t[status as CopyKey] || status}</span>;
}
export function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function CheckNote({ children }: { children: ReactNode }) {
  return (
    <p className="check-note">
      <Check size={16} />
      {children}
    </p>
  );
}
export function CartIcon() {
  return <ShoppingBag size={21} strokeWidth={1.5} />;
}
