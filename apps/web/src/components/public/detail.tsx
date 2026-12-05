import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ImageOff } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function detailMetadata(locale: 'ar' | 'en', path: string, slug: string, publicPath: string): Promise<Metadata> {
  const item = await apiGet<{ name?: string; title?: string; summary?: string; description?: string }>(
    `/public/${path}/${slug}?locale=${locale}`,
  );
  return localeMeta(locale, `${publicPath}/${slug}`, item?.name ?? item?.title ?? slug, item?.summary ?? item?.description);
}

export async function Detail({
  locale,
  path,
  slug,
}: {
  locale: 'ar' | 'en';
  path: string;
  slug: string;
}) {
  const item = await apiGet<{ name?: string; title?: string; body: string; images?: { url: string; alt: string }[] }>(
    `/public/${path}/${slug}?locale=${locale}`,
  );
  if (!item) notFound();
  const title = item.name ?? item.title;
  return (
    <article className="container-page page-intro detail-layout">
      <div>
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href={`/${locale}`}>{locale === 'ar' ? 'الرئيسية' : 'Home'}</a>
          <span aria-hidden="true">/</span>
          <span>{title}</span>
        </nav>
        <div className="media-frame">
          {item.images?.[0] ? <img src={item.images[0].url} alt={item.images[0].alt || title || ''} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
        </div>
      </div>
      <div>
        <div className="gold-rule" />
        <h1 className="display" style={{ marginTop: '0.8rem', fontSize: 'clamp(2rem, 3vw, 2.8rem)' }}>{title}</h1>
        <div className="prose" style={{ marginTop: '1.25rem' }} dangerouslySetInnerHTML={{ __html: item.body }} />
      </div>
    </article>
  );
}
