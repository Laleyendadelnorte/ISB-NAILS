'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Search,
  Heart,
  UserRound,
  Menu,
  X,
  ArrowRight,
  Globe2,
  ChevronDown,
  Flower2,
  ArrowUpRight,
  LoaderCircle,
} from 'lucide-react';
import { marketInfo } from '@/lib/i18n';
import type { MarketCode } from '@/lib/store-types';
import { StoreProvider, useStore, api } from './store-context';
import { CartIcon } from './ui';
function Brand({ light = false }: { light?: boolean }) {
  const { href } = useStore();
  return (
    <Link
      prefetch={false}
      href={href()}
      className={`store-brand ${light ? 'light' : ''}`}
      aria-label="ISB Nails"
    >
      <Flower2 size={29} strokeWidth={1.1} />
      <span>
        <strong>
          ISB<span>NAILS</span>
        </strong>
        <small>PROFESSIONAL NAIL SYSTEM</small>
      </span>
    </Link>
  );
}
function MarketSelector() {
  const { market, t } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <label className="market-select">
      <Globe2 size={14} />
      <span className="sr-only">{t.country}</span>
      <select
        aria-label={t.country}
        value={market}
        onChange={(e) => {
          const next = e.target.value;
          const tail = pathname.split('/').slice(2).join('/');
          router.push(`/${next}${tail ? `/${tail}` : ''}`);
        }}
      >
        {Object.entries(marketInfo).map(([code, info]) => (
          <option key={code} value={code}>
            {info.short} · {info.currency} · {code === 'us' ? 'EN' : 'ES'}
          </option>
        ))}
      </select>
      <ChevronDown size={12} />
    </label>
  );
}
function Header() {
  const { t, href, cartCount } = useStore();
  const pathname = usePathname(),
    router = useRouter();
  const [menu, setMenu] = useState(false),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState('');
  const nav = [
    ['/shop', t.shop],
    ['/academy', t.academy],
    ['/distributors', t.distributors],
    ['/about', t.about],
  ];
  function submit(e: FormEvent) {
    e.preventDefault();
    setSearch(false);
    router.push(href(`/shop?q=${encodeURIComponent(query)}`));
  }
  return (
    <>
      <a href="#main-content" className="skip-link">
        {t.skip}
      </a>
      <div className="announcement">
        <span>
          {t.demo} <i /> <span className="announcement-note">{t.demoNote}</span>
        </span>
        <MarketSelector />
      </div>
      <header className="store-header">
        <div className="header-inner">
          <button
            className="icon-button mobile-menu-button"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? t.close : t.menu}
            aria-expanded={menu}
          >
            {menu ? <X size={23} /> : <Menu size={23} />}
          </button>
          <Brand />
          <nav className="desktop-nav" aria-label={t.explore}>
            {nav.map(([path, label]) => (
              <Link
                prefetch={false}
                key={path}
                href={href(path)}
                className={pathname.startsWith(href(path)) ? 'active' : ''}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className="icon-button"
              onClick={() => setSearch(!search)}
              aria-label={t.search}
              aria-expanded={search}
            >
              <Search size={20} strokeWidth={1.5} />
            </button>
            <Link
              prefetch={false}
              className="icon-button hide-small"
              href={href('/account')}
              aria-label={t.account}
            >
              <UserRound size={20} strokeWidth={1.5} />
            </Link>
            <Link
              prefetch={false}
              className="icon-button hide-small"
              href={href('/favorites')}
              aria-label={t.favorites}
            >
              <Heart size={20} strokeWidth={1.5} />
            </Link>
            <Link
              prefetch={false}
              className="icon-button bag-link"
              href={href('/cart')}
              aria-label={`${t.cart} (${cartCount})`}
            >
              <CartIcon />
              {cartCount > 0 && <span className="bag-count">{cartCount}</span>}
            </Link>
          </div>
        </div>
        {search && (
          <form className="header-search" onSubmit={submit}>
            <Search size={21} />
            <input
              aria-label={t.searchLabel}
              placeholder={t.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            <button type="submit" className="text-button">
              {t.search}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => setSearch(false)}
              aria-label={t.close}
            >
              <X size={20} />
            </button>
          </form>
        )}
        {menu && (
          <nav className="mobile-nav" aria-label={t.menu}>
            {[
              ...nav,
              ['/account', t.account],
              ['/favorites', t.favorites],
              ['/learn', t.learn],
              ['/contact', t.contact],
            ].map(([path, label]) => (
              <Link prefetch={false} key={path} href={href(path)} onClick={() => setMenu(false)}>
                {label}
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </nav>
        )}
      </header>
    </>
  );
}
function Newsletter() {
  const { t, market, notify } = useStore();
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    try {
      await api('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: data.get('email'), market, consent: true }),
      });
      setDone(true);
      form.reset();
      notify(t.newsletterSuccess);
    } catch (e) {
      notify(e instanceof Error ? e.message : t.error, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="newsletter">
      <div>
        <p className="eyebrow">{t.letterLabel}</p>
        <h2>{t.newsletterTitle}</h2>
        <p>{t.newsletterDescription}</p>
      </div>
      <form onSubmit={submit}>
        <div className="newsletter-input">
          <input
            name="email"
            type="email"
            aria-label={t.newsletterEmailLabel}
            placeholder={t.emailPlaceholder}
            required
          />
          <button disabled={busy} aria-label={t.subscribe}>
            {busy ? <LoaderCircle size={21} className="spin" /> : <ArrowRight size={24} />}
          </button>
        </div>
        <label className="checkbox-field">
          <input type="checkbox" name="consent" required />
          <span>{t.newsletterConsent}</span>
        </label>
        {done && <p role="status">{t.newsletterSuccess}</p>}
      </form>
    </section>
  );
}
function Footer() {
  const { t, href } = useStore();
  return (
    <>
      <Newsletter />
      <footer className="store-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand light />
            <p>{t.footerDescription}</p>
            <span className="footer-demo">{t.demo}</span>
          </div>
          <div>
            <h3>{t.explore}</h3>
            <Link prefetch={false} href={href('/shop')}>
              {t.shop}
            </Link>
            <Link prefetch={false} href={href('/academy')}>
              {t.academy}
            </Link>
            <Link prefetch={false} href={href('/distributors')}>
              {t.distributors}
            </Link>
            <Link prefetch={false} href={href('/about')}>
              {t.about}
            </Link>
          </div>
          <div>
            <h3>{t.support}</h3>
            <Link prefetch={false} href={href('/contact')}>
              {t.contact}
            </Link>
            <Link prefetch={false} href={href('/account')}>
              {t.account}
            </Link>
            <Link prefetch={false} href={href('/learn')}>
              {t.learn}
            </Link>
            <Link prefetch={false} href={href('/favorites')}>
              {t.favorites}
            </Link>
          </div>
          <div>
            <h3>{t.follow}</h3>
            {Object.entries(marketInfo).map(([code, info]) => (
              <Link prefetch={false} key={code} href={`/${code}`}>
                {info.name}
                <ArrowUpRight size={13} />
              </Link>
            ))}
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} ISB Nails. {t.rights}
          </span>
          <div>
            <Link prefetch={false} href={href('/privacy')}>
              {t.privacy}
            </Link>
            <Link prefetch={false} href={href('/terms')}>
              {t.terms}
            </Link>
          </div>
          <span>{t.footerNote}</span>
        </div>
      </footer>
    </>
  );
}
export function StoreShell({ market, children }: { market: MarketCode; children: ReactNode }) {
  return (
    <StoreProvider market={market}>
      <div className="storefront">
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
      </div>
    </StoreProvider>
  );
}
