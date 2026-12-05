import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GalleryBand } from '@/components/public/gallery-band';
import { HeroSlider } from '@/components/public/hero-slider';
import { JsonLd } from '@/components/public/json-ld';
import { ProductCard } from '@/components/public/product-card';
import { ProjectSpotlight } from '@/components/public/project-spotlight';
import { ServiceStories } from '@/components/public/service-stories';
import { apiGet, type HomePayload } from '@/lib/api';
import { localeMeta, publicOrigin } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const title = safeLocale === 'ar' ? 'الصقر' : 'ALSAKR';
  const description = safeLocale === 'ar' ? 'الموقع التعريفي لشركة الصقر.' : 'ALSAKR corporate website.';
  return localeMeta(safeLocale, '/', title, description);
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const home = await apiGet<HomePayload>(`/public/home?locale=${safeLocale}`, [`home:${safeLocale}`]);
  const hero = home?.sections.find((section) => section.type === 'hero')?.content;
  const servicesBand = home?.sections.find((section) => section.type === 'services')?.content;
  const projectsBand = home?.sections.find((section) => section.type === 'projects')?.content;
  const galleryBand = home?.sections.find((section) => section.type === 'gallery')?.content;
  const products = home?.featuredProducts ?? [];
  const slides = hero?.slides?.filter((slide) => slide.title) ?? [];
  const heroSlides = slides.length
    ? slides
    : [{
        title: hero?.title ?? 'ALSAKR',
        subtitle: hero?.body,
        ctaLabel: hero?.primaryCtaLabel,
        ctaHref: hero?.primaryCtaHref ?? '/products',
      }];
  const services = home?.services ?? [];
  const projects = home?.projects ?? [];
  const albums = home?.albums ?? [];
  const origin = publicOrigin();
  const sameAs = (home?.settings.socialLinks ?? []).map((link) => link.url).filter(Boolean);
  const Forward = safeLocale === 'ar' ? ArrowLeft : ArrowRight;
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: home?.settings.companyName ?? (safeLocale === 'ar' ? 'الصقر' : 'ALSAKR'),
          url: `${origin}/${safeLocale}`,
          logo: `${origin}${home?.settings.logoUrl && !home.settings.logoUrl.startsWith('/brand/') ? home.settings.logoUrl : '/brand/logo.webp'}`,
          ...(sameAs.length ? { sameAs } : {}),
        }}
      />
      {hero ? (
        <HeroSlider
          locale={safeLocale}
          slides={heroSlides}
          brands={hero.brandLogos?.length ? hero.brandLogos : (hero.brands ?? []).map((name) => ({ name }))}
        />
      ) : null}
      {hero?.tiles?.length ? (
        <section className="catalog-tiles" aria-label={safeLocale === 'ar' ? 'تصنيفات المنتجات' : 'Product categories'}>
          <div className="container-page tile-grid" data-count={hero.tiles.length}>
            {hero.tiles.map((tile) => (
              <a key={tile.href + tile.title} href={`/${safeLocale}${tile.href}`}>
                <img src={tile.imageUrl} alt="" />
                <span>{tile.title}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
      {(home?.sections ?? []).filter((section) => section.type === 'featured_products').map((section, index, bands) => {
        const band = section.products?.length ? section.products : (index === 0 && bands.every((item) => !item.products?.length) ? products : []);
        if (!band.length) return null;
        const cols = band.length <= 2 ? 2 : band.length === 3 ? 3 : band.length === 4 ? 4 : 5;
        return (
          <section key={section.id} className={index % 2 === 0 ? 'section product-band' : 'section product-band is-alt'}>
            <div className="container-page">
              <div className="section-head">
                <div>
                  <div className="gold-rule" />
                  <h2 style={{ marginTop: '0.8rem' }}>{section.content?.title || (safeLocale === 'ar' ? 'الأكثر طلباً' : 'Popular products')}</h2>
                </div>
                <a className="text-link" href={`/${safeLocale}/products`}>
                  {safeLocale === 'ar' ? 'كل المنتجات' : 'All products'}
                  <Forward className="icon icon-sm" aria-hidden="true" />
                </a>
              </div>
              <div className={`product-grid cols-${cols}`}>
                {band.map((product) => <ProductCard key={product.id} locale={safeLocale} product={product} />)}
              </div>
            </div>
          </section>
        );
      })}
      {servicesBand && services.length ? (
        <section className="section story-band">
          <div className="container-page">
            <div className="section-head">
              <div>
                <h2 className="story-heading">{servicesBand.title || (safeLocale === 'ar' ? 'الخدمات' : 'Services')}</h2>
                {servicesBand.body ? <p className="text-muted-text">{servicesBand.body}</p> : null}
              </div>
              <a className="btn story-all" href={`/${safeLocale}/services`}>
                {(servicesBand.primaryCtaHref === '/services' && servicesBand.primaryCtaLabel) || (safeLocale === 'ar' ? 'كل الخدمات' : 'All services')}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
            <ServiceStories locale={safeLocale} items={services} />
          </div>
        </section>
      ) : null}
      {projectsBand && projects.length ? (
        <ProjectSpotlight
          locale={safeLocale}
          title={projectsBand.title || (safeLocale === 'ar' ? 'المشروعات' : 'Projects')}
          body={projectsBand.body}
          allHref={`/${safeLocale}${projectsBand.primaryCtaHref === '/projects' ? '/projects' : '/previous-work'}`}
          allLabel={
            (projectsBand.primaryCtaHref === '/projects' && projectsBand.primaryCtaLabel)
            || (projectsBand.primaryCtaHref === '/projects'
              ? (safeLocale === 'ar' ? 'كل المشروعات' : 'All projects')
              : (safeLocale === 'ar' ? 'أعمال سابقة' : 'Previous work'))
          }
          projects={projects}
        />
      ) : null}
      {galleryBand && albums.length ? (
        <GalleryBand
          locale={safeLocale}
          title={galleryBand.title || (safeLocale === 'ar' ? 'معرض الصور' : 'Gallery')}
          body={galleryBand.body}
          allHref={`/${safeLocale}/gallery`}
          allLabel={(galleryBand.primaryCtaHref === '/gallery' && galleryBand.primaryCtaLabel) || (safeLocale === 'ar' ? 'كل الألبومات' : 'All albums')}
          albums={albums}
        />
      ) : null}
    </>
  );
}
