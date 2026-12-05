import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ImageOff } from 'lucide-react';
import { detailMetadata } from '@/components/public/detail';
import { placeLabel } from '@/components/public/places';
import { ProjectTile, workImageAlt, type ProjectListItem } from '@/components/public/project-tile';
import { apiGet } from '@/lib/api';

type Work = ProjectListItem & {
  body: string;
  images?: { url: string; alt: string }[];
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  return detailMetadata(locale === 'en' ? 'en' : 'ar', 'previous-work', slug, '/previous-work');
}

export default async function PreviousWorkDetail({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const ar = safeLocale === 'ar';
  const work = await apiGet<Work>(`/public/previous-work/${slug}?locale=${safeLocale}`);
  if (!work?.title) notFound();
  const title = work.title;
  const list = await apiGet<{ items: ProjectListItem[] }>(`/public/previous-work?locale=${safeLocale}&pageSize=100`);
  const related = (list?.items ?? [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.id !== work.id)
    .slice(0, 3);
  const images = work.images ?? [];
  const place = placeLabel(work.location, safeLocale);
  const Forward = ar ? ArrowLeft : ArrowRight;
  const facts = [
    typeof work.year === 'number' ? { key: 'year', label: ar ? 'السنة' : 'Year', value: String(work.year), ltr: true } : null,
    place ? { key: 'place', label: ar ? 'الموقع' : 'Place', value: place, ltr: false } : null,
  ].filter((fact): fact is { key: string; label: string; value: string; ltr: boolean } => Boolean(fact));

  return (
    <article className="projects-page">
      <div className="container-page page-intro detail-layout">
        <div className="detail-gallery">
          <nav className="crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href={`/${safeLocale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <a href={`/${safeLocale}/previous-work`}>{ar ? 'أعمال سابقة' : 'Previous work'}</a>
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>
          <div className="media-frame">
            {images[0] ? <img src={images[0].url} alt={workImageAlt(images[0].alt, title)} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
          </div>
          {images.slice(1).map((image) => (
            <img key={image.url} className="media-frame" src={image.url} alt={workImageAlt(image.alt, title)} />
          ))}
        </div>
        <div>
          <p className="section-kicker">{ar ? 'عمل سابق' : 'Previous work'}</p>
          <h1 className="display" style={{ fontSize: 'clamp(2rem, 3vw, 2.8rem)' }}>{title}</h1>
          {facts.length ? (
            <dl className="detail-facts">
              {facts.map((fact) => (
                <div key={fact.key}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.ltr ? <bdi dir="ltr">{fact.value}</bdi> : fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {work.summary ? <p className="detail-summary">{work.summary}</p> : null}
          <div className="prose" style={{ marginTop: '1.25rem' }} dangerouslySetInnerHTML={{ __html: work.body }} />
          <div className="detail-actions">
            <a className="btn btn-gold" href={`/${safeLocale}/contact`}>
              {ar ? 'اطلب عملًا مشابهًا' : 'Request similar work'}
              <Forward className="icon icon-sm" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
      {related.length ? (
        <section className="projects-catalog" aria-labelledby="related-work">
          <div className="container-page">
            <div className="section-head">
              <div>
                <div className="gold-rule" />
                <h2 id="related-work" style={{ marginTop: '0.8rem' }}>{ar ? 'أعمال أخرى' : 'More work'}</h2>
              </div>
              <a className="text-link" href={`/${safeLocale}/previous-work`}>
                {ar ? 'كل الأعمال السابقة' : 'All previous work'}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
            <div className="projects-board">
              {related.map(({ item, index }) => (
                <ProjectTile
                  key={item.id}
                  locale={safeLocale}
                  href={`/${safeLocale}/previous-work/${item.slug}`}
                  item={item}
                  index={index}
                  kicker={ar ? 'عمل سابق' : 'Previous work'}
                  more={ar ? 'عرض العمل' : 'View work'}
                  contain
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
