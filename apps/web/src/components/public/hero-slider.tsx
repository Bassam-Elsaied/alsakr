'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HeroBrand, HeroSlide } from '@/lib/api';

export function HeroSlider({
  locale,
  slides,
  brands,
}: {
  locale: 'ar' | 'en';
  slides: HeroSlide[];
  brands: HeroBrand[];
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const slide = slides[Math.min(index, Math.max(count - 1, 0))];
  const NextIcon = locale === 'ar' ? ChevronLeft : ChevronRight;
  const PrevIcon = locale === 'ar' ? ChevronRight : ChevronLeft;

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), 6500);
    return () => window.clearTimeout(timer);
  }, [count, index, paused]);

  if (!slide) return null;

  return (
    <section
      className="store-hero"
      aria-roledescription={locale === 'ar' ? 'عرض شرائح' : 'carousel'}
      aria-label={locale === 'ar' ? 'تعريف الشركة' : 'Company introduction'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="container-page store-hero-slide">
        <div key={index} className="store-hero-copy">
          {slide.logoUrl ? <img className="store-hero-logo" src={slide.logoUrl} alt={slide.logoAlt || ''} /> : null}
          <h1>{slide.title}</h1>
          {slide.subtitle ? <p className="store-hero-sub">{slide.subtitle}</p> : null}
          {slide.ctaLabel ? (
            <a className="btn store-hero-btn" href={`/${locale}${slide.ctaHref || '/products'}`}>
              {slide.ctaLabel}
            </a>
          ) : null}
        </div>
        <div key={`visual-${index}`} className="store-hero-visual">
          {slide.imageUrl ? <img src={slide.imageUrl} alt={slide.imageAlt || ''} /> : null}
        </div>
        {count > 1 ? (
          <>
            <button
              className="hero-arrow prev"
              type="button"
              aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
              onClick={() => setIndex((current) => (current - 1 + count) % count)}
            >
              <PrevIcon className="icon" aria-hidden="true" />
            </button>
            <button
              className="hero-arrow next"
              type="button"
              aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
              onClick={() => setIndex((current) => (current + 1) % count)}
            >
              <NextIcon className="icon" aria-hidden="true" />
            </button>
            <div className="hero-dots" role="tablist" aria-label={locale === 'ar' ? 'الشرائح' : 'Slides'}>
              {slides.map((item, dot) => (
                <button
                  key={`${item.title}-${dot}`}
                  className={dot === index ? 'hero-dot is-active' : 'hero-dot'}
                  type="button"
                  role="tab"
                  aria-selected={dot === index}
                  aria-label={item.title || (locale === 'ar' ? `الشريحة ${dot + 1}` : `Slide ${dot + 1}`)}
                  onClick={() => setIndex(dot)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
      <p className="sr-only" aria-live="polite">{slide.title}</p>
      {brands.length ? (
        <div className="brand-marquee">
          <div className="brand-track">
            {[0, 1].map((copy) =>
              brands.map((brand) => (
                <a
                  key={`${copy}-${brand.name}`}
                  className={copy === 1 ? 'brand-chip brand-clone' : 'brand-chip'}
                  tabIndex={copy === 1 ? -1 : undefined}
                  aria-hidden={copy === 1 ? true : undefined}
                  href={`/${locale}/products?q=${encodeURIComponent(brand.name)}`}
                >
                  {brand.imageUrl ? <img src={brand.imageUrl} alt={copy === 1 ? '' : brand.name} /> : brand.name}
                </a>
              )),
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
