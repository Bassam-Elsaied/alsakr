import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ImageOff } from 'lucide-react';
import { InquireButton } from '@/components/public/inquire-button';
import { ProductCard } from '@/components/public/product-card';
import { RelatedRail } from '@/components/public/related-rail';
import { JsonLd } from '@/components/public/json-ld';
import { apiGet, money, type ProductCard as Product } from '@/lib/api';
import { localeMeta, publicOrigin } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const product = await apiGet<Product>(`/public/products/${slug}?locale=${safeLocale}`);
  return localeMeta(safeLocale, `/products/${slug}`, product?.name ?? slug, product?.summary);
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const product = await apiGet<Product>(`/public/products/${slug}?locale=${safeLocale}`);
  if (!product) notFound();
  const price = money(product.price, safeLocale);
  const origin = publicOrigin();
  const ar = safeLocale === 'ar';
  const Forward = ar ? ArrowLeft : ArrowRight;
  const relatedHref = product.categorySlug
    ? `/${safeLocale}/products?category=${encodeURIComponent(product.categorySlug)}`
    : `/${safeLocale}/products`;
  const relatedMore = product.categoryName
    ? (ar ? `المزيد من ${product.categoryName}` : `More ${product.categoryName}`)
    : (ar ? 'كل المنتجات' : 'All products');
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: safeLocale === 'ar' ? 'الرئيسية' : 'Home', item: `${origin}/${safeLocale}` },
            { '@type': 'ListItem', position: 2, name: safeLocale === 'ar' ? 'المنتجات' : 'Products', item: `${origin}/${safeLocale}/products` },
            { '@type': 'ListItem', position: 3, name: product.name, item: `${origin}/${safeLocale}/products/${product.slug}` },
          ],
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.summary,
          image: product.images?.[0]?.url ? `${origin}${product.images[0].url}` : undefined,
          ...(product.price
            ? { offers: { '@type': 'Offer', price: product.price.amount, priceCurrency: product.price.currency } }
            : {}),
        }}
      />
      <article className="container-page page-intro detail-layout">
        <div className="detail-gallery">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href={`/${safeLocale}`}>{safeLocale === 'ar' ? 'الرئيسية' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <a href={`/${safeLocale}/products`}>{safeLocale === 'ar' ? 'المنتجات' : 'Products'}</a>
            <span aria-hidden="true">/</span>
            <span>{product.name}</span>
          </nav>
          <div className="media-frame">
            {product.images?.[0] ? <img src={product.images[0].url} alt={product.images[0].alt || product.name} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
          </div>
          {(product.images ?? []).slice(1).map((image) => (
            <img key={image.url} src={image.url} alt={image.alt} className="media-frame" />
          ))}
        </div>
        <div>
          {product.categoryName ? <p className="section-kicker">{product.categoryName}</p> : <div className="gold-rule" />}
          <h1 className="display" style={{ fontSize: 'clamp(2rem, 3vw, 2.8rem)' }}>{product.name}</h1>
          {price ? <p className="price" style={{ marginTop: '1rem', fontSize: '1.6rem' }}><bdi>{price}</bdi></p> : null}
          <div className="prose" style={{ marginTop: '1.25rem' }} dangerouslySetInnerHTML={{ __html: product.description ?? '' }} />
          {product.specs?.length ? (
            <dl className="spec-grid">
              {product.specs.map((spec) => (
                <div key={spec.label}>
                  <dt className="text-muted-text">{spec.label}</dt>
                  <dd>{spec.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div style={{ marginTop: '1.5rem' }}>
            <InquireButton productId={product.id} label={safeLocale === 'ar' ? 'استفسر عن المنتج' : 'Ask about this product'} />
          </div>
        </div>
      </article>
      {product.related?.length ? (
        <section className="related-band" aria-labelledby="related-title">
          <div className="container-page">
            <div className="section-head">
              <div>
                <div className="gold-rule" />
                <h2 id="related-title">{ar ? 'منتجات ذات صلة' : 'Related products'}</h2>
              </div>
              <a className="text-link" href={relatedHref}>
                {relatedMore}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
            <RelatedRail locale={safeLocale}>
              {product.related.map((item) => (
                <ProductCard key={item.id} locale={safeLocale} product={item} variant="shop" heading="h3" />
              ))}
            </RelatedRail>
          </div>
        </section>
      ) : null}
    </>
  );
}
