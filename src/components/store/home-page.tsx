'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  Flower2,
  Sparkles,
  GraduationCap,
  Globe2,
  ChevronRight,
  FlaskConical,
  Paintbrush,
  Palette,
  Gem,
} from 'lucide-react';
import { useStore, useResource } from './store-context';
import { ButtonLink, SectionTitle, ProductCard, Loading, ErrorState } from './ui';
import type { Product } from '@/lib/store-types';
export function HomePage() {
  const { t, market, href } = useStore();
  const products = useResource<{ items: Product[] }>(
    `/api/products?market=${market}&sort=featured`,
  );
  const display = products.data
    ? [...products.data.items].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 4)
    : [];
  const categories = [
    {
      key: 'Liquids',
      name: t.catLiquids,
      desc: t.catLiquidsDesc,
      Icon: FlaskConical,
      color: 'liquids',
    },
    { key: 'Powders', name: t.catPowders, desc: t.catPowdersDesc, Icon: Gem, color: 'powders' },
    { key: 'Gels', name: t.catGels, desc: t.catGelsDesc, Icon: Palette, color: 'gels' },
    { key: 'Tools', name: t.catTools, desc: t.catToolsDesc, Icon: Paintbrush, color: 'tools' },
  ];
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span />
            {t.heroEyebrow}
          </p>
          <h1>
            {t.heroTitle}
            <br />
            <em>{t.heroItalic}</em>
          </h1>
          <p className="hero-description">{t.heroDescription}</p>
          <div className="hero-buttons">
            <ButtonLink href={href('/shop')}>{t.exploreShop}</ButtonLink>
            <Link prefetch={false} className="text-link" href={href('/academy')}>
              {t.exploreAcademy}
              <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="hero-footer">
            <div className="hero-line" />
            <span>{t.heroCaption}</span>
          </div>
        </div>
        <div className="hero-visual" aria-label="ISB Nails Acrygel Solution">
          <div className="hero-disc" />
          <div className="hero-word" aria-hidden="true">
            {t.createWord}
          </div>
          <div className="hero-pedestal" />
          <img
            className="hero-bottle"
            src="/images/acrygel-solution.png"
            alt="ISB Nails Acrygel Solution"
            loading="eager"
            fetchPriority="high"
          />
          <span className="hero-spark spark-one" aria-hidden="true">
            ✳
          </span>
          <span className="hero-spark spark-two" aria-hidden="true">
            ✧
          </span>
          <div className="hero-stamp" aria-hidden="true">
            <Flower2 size={31} strokeWidth={1} />
            <span>{t.madeForArt}</span>
          </div>
          <div className="hero-caption">
            <span>01 / {t.essentialLabel}</span>
            <span>ACRYGEL SOLUTION</span>
            <Link prefetch={false} href={href('/shop')} aria-label={t.exploreShop}>
              <ArrowUpRight size={22} />
            </Link>
          </div>
        </div>
      </section>
      <section className="values-strip">
        {[
          { Icon: Sparkles, label: t.professionals },
          { Icon: GraduationCap, label: t.education },
          { Icon: Flower2, label: t.community },
          { Icon: Globe2, label: t.marketSelection },
        ].map(({ Icon, label }) => (
          <div key={label}>
            <Icon size={19} strokeWidth={1.4} />
            <span>{label}</span>
          </div>
        ))}
      </section>
      <section className="store-section collection-section">
        <SectionTitle
          eyebrow={t.collectionEyebrow}
          title={t.collectionTitle}
          description={t.collectionDescription}
          action={
            <Link prefetch={false} className="text-link" href={href('/shop')}>
              {t.viewAll}
              <ArrowUpRight size={18} />
            </Link>
          }
        />
        {products.loading ? (
          <Loading cards={4} />
        ) : products.error ? (
          <ErrorState message={products.error} retry={products.reload} />
        ) : (
          <div className="product-grid">
            {display?.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
      <section className="store-section categories-section">
        <SectionTitle eyebrow={t.categoriesEyebrow} title={t.categoriesTitle} />
        <div className="category-grid">
          {categories.map(({ key, name, desc, Icon, color }, index) => (
            <Link
              prefetch={false}
              className={`category-card ${color}`}
              href={href(`/shop?category=${key}`)}
              key={key}
            >
              <span className="category-number" aria-hidden="true">
                0{index + 1}
              </span>
              <Icon className="category-illustration" size={67} strokeWidth={0.7} />
              <div>
                <h3>{name}</h3>
                <p>{desc}</p>
              </div>
              <ArrowUpRight className="category-arrow" size={23} />
            </Link>
          ))}
        </div>
      </section>
      <section className="academy-feature">
        <Link prefetch={false} className="academy-poster" href={href('/academy')}>
          <div className="poster-top">
            <span>
              ISB
              <br />
              ACADEMY
            </span>
            <ArrowUpRight size={29} strokeWidth={1} />
          </div>
          <div className="poster-arch">
            <div className="nail-art nail-one" />
            <div className="nail-art nail-two" />
            <div className="nail-art nail-three" />
            <div className="nail-art nail-four" />
            <span className="poster-star" aria-hidden="true">
              ✧
            </span>
          </div>
          <div className="poster-bottom">
            <span>{t.academyCard}</span>
            <p>{t.academyCardTitle}</p>
          </div>
        </Link>
        <div className="academy-feature-copy">
          <p className="eyebrow">{t.academyEyebrow}</p>
          <h2>
            {t.academyTitle}
            <br />
            <em>{t.academyItalic}</em>
          </h2>
          <p>{t.academyDescription}</p>
          <ButtonLink href={href('/academy')}>{t.academyCta}</ButtonLink>
          <div className="academy-detail">
            <span>01</span>
            <p>{t.academyCardNote}</p>
            <Flower2 size={25} strokeWidth={1} />
          </div>
        </div>
      </section>
      <section className="b2b-banner">
        <div className="b2b-flower">
          <Flower2 size={120} strokeWidth={0.5} />
        </div>
        <div>
          <p className="eyebrow">{t.b2bEyebrow}</p>
          <h2>{t.b2bTitle}</h2>
          <p>{t.b2bDescription}</p>
        </div>
        <ButtonLink secondary href={href('/distributors')}>
          {t.b2bCta}
        </ButtonLink>
      </section>
    </>
  );
}
