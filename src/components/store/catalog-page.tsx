'use client';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore, useResource } from './store-context';
import { PageIntro, ProductCard, Loading, ErrorState, EmptyState, ButtonLink } from './ui';
import type { Product } from '@/lib/store-types';
import { categoryName } from '@/lib/i18n';
export function CatalogPage({
  favorites = false,
  wholesale = false,
}: {
  favorites?: boolean;
  wholesale?: boolean;
}) {
  const { t, market, href, favoriteIds, cart, user } = useStore();
  const params = useSearchParams(),
    router = useRouter();
  const [query, setQuery] = useState(params.get('q') || ''),
    [category, setCategory] = useState(params.get('category') || ''),
    [sort, setSort] = useState('featured');
  const resource = useResource<{ items: Product[]; minOrderQuantity?: number }>(
    wholesale
      ? `/api/distributors/catalog?market=${market}`
      : favorites
        ? `/api/favorites?market=${market}`
        : `/api/products?market=${market}`,
  );
  useEffect(() => {
    setQuery(params.get('q') || '');
    setCategory(params.get('category') || '');
  }, [params]);
  const items = useMemo(() => {
    let result = (resource.data?.items || []).filter(
      (p) => !favorites || favoriteIds.includes(p.id),
    );
    if (query) {
      const q = query.toLocaleLowerCase();
      result = result.filter((p) =>
        `${p.name} ${p.category} ${p.description}`.toLocaleLowerCase().includes(q),
      );
    }
    if (category) {
      const aliases: Record<string, string[]> = {
        Liquids: ['liquids', 'líquidos', 'liquidos'],
        Powders: ['powders', 'polvos', 'acrílicos', 'acrilicos', 'acrylics'],
        Gels: ['gels', 'geles'],
        Tools: ['tools', 'herramientas'],
      };
      const match = aliases[category] || [category.toLowerCase()];
      result = result.filter((p) => match.some((v) => p.category.toLowerCase().includes(v)));
    }
    return [...result].sort((a, b) =>
      sort === 'price-asc'
        ? a.priceMinor - b.priceMinor
        : sort === 'price-desc'
          ? b.priceMinor - a.priceMinor
          : sort === 'name'
            ? a.name.localeCompare(b.name)
            : Number(b.featured) - Number(a.featured),
    );
  }, [resource.data, query, category, sort, favorites, favoriteIds]);
  const categories = Array.from(new Set(resource.data?.items.map((p) => p.category) || []));
  const reset = () => {
    setQuery('');
    setCategory('');
    setSort('featured');
    router.replace(href(favorites ? '/favorites' : wholesale ? '/distributors/catalog' : '/shop'));
  };
  return (
    <div className="store-section catalog-page">
      <PageIntro
        eyebrow={favorites ? t.personalEdit : wholesale ? t.professionalLabel : t.collectionLabel}
        title={favorites ? t.favoritesTitle : wholesale ? t.b2bCatalog : t.shopTitle}
        description={favorites ? t.favoritesDescription : t.shopDescription}
      />
      {wholesale && (
        <div className="wholesale-notice">
          <strong>{t.wholesalePricing}</strong>
          <span>
            {t.minimumOrder}: {resource.data?.minOrderQuantity || cart?.minOrderQuantity || 6}{' '}
            {t.units}
          </span>
        </div>
      )}
      {!favorites && (
        <div className="catalog-toolbar">
          <div className="catalog-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t.searchLabel}
              placeholder={t.searchPlaceholder}
            />
            {query && (
              <button aria-label={t.resetFilters} onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            )}
          </div>
          <label>
            <SlidersHorizontal size={16} />
            <span className="sr-only">{t.category}</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label={t.category}
            >
              <option value="">{t.all}</option>
              {category && !categories.includes(category) && (
                <option value={category}>{categoryName(category, market)}</option>
              )}
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryName(c, market)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">{t.sort}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t.sort}>
              <option value="featured">{t.sortFeatured}</option>
              <option value="price-asc">{t.sortLow}</option>
              <option value="price-desc">{t.sortHigh}</option>
              <option value="name">{t.sortName}</option>
            </select>
          </label>
        </div>
      )}
      {resource.loading ? (
        <Loading cards={8} />
      ) : resource.error ? (
        <>
          <ErrorState message={resource.error} retry={resource.reload} />
          {wholesale && (
            <div className="protected-catalog-action">
              <ButtonLink
                href={href(
                  user
                    ? '/distributors'
                    : `/account?next=${encodeURIComponent(href('/distributors'))}`,
                )}
              >
                {user ? t.b2bApplication : t.login}
              </ButtonLink>
            </div>
          )}
        </>
      ) : items.length ? (
        <>
          <div className="catalog-count">
            <span>
              {items.length} {t.results}
            </span>
            {(query || category) && (
              <button className="text-button" onClick={reset}>
                {t.resetFilters}
                <X size={14} />
              </button>
            )}
          </div>
          <div className="product-grid">
            {items.map((product) => (
              <ProductCard product={product} key={product.id} />
            ))}
          </div>
        </>
      ) : (
        <EmptyState title={favorites ? t.favoritesEmpty : t.emptyProducts}>
          {favorites ? (
            <ButtonLink href={href('/shop')}>{t.exploreShop}</ButtonLink>
          ) : (
            <button className="store-button" onClick={reset}>
              {t.resetFilters}
            </button>
          )}
        </EmptyState>
      )}
    </div>
  );
}
