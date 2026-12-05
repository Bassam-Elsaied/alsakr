import { ImageOff } from 'lucide-react';
import { apiGet } from '@/lib/api';

type Item = {
  id: string;
  slug: string;
  name?: string;
  title?: string;
  summary?: string;
  description?: string;
  coverUrl?: string | null;
  publishedAt?: string | null;
  image?: { url: string; alt: string } | null;
};

export async function Listing({
  locale,
  kind,
}: {
  locale: 'ar' | 'en';
  kind: 'projects' | 'previous-work' | 'albums';
}) {
  const titles = {
    projects: locale === 'ar' ? 'المشروعات' : 'Projects',
    'previous-work': locale === 'ar' ? 'أعمال سابقة' : 'Previous work',
    albums: locale === 'ar' ? 'معرض الصور' : 'Gallery',
  };
  const path = kind === 'albums' ? 'albums' : kind;
  const payload = await apiGet<{ items: Item[] }>(`/public/${path}?locale=${locale}`);
  const items = payload?.items ?? [];
  const base = kind === 'albums' ? 'gallery' : kind;
  return (
    <section className="container-page page-intro" style={{ paddingBottom: '4rem' }}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href={`/${locale}`}>{locale === 'ar' ? 'الرئيسية' : 'Home'}</a>
        <span aria-hidden="true">/</span>
        <span>{titles[kind]}</span>
      </nav>
      <div className="gold-rule" />
      <h1 className="display" style={{ marginTop: '0.8rem' }}>{titles[kind]}</h1>
      {items.length === 0 ? <p className="empty-state">{locale === 'ar' ? 'لا يوجد محتوى منشور بعد.' : 'Nothing has been published yet.'}</p> : null}
      <div className="product-grid cols-3" style={{ marginTop: '1.75rem' }}>
        {items.map((item) => {
          const image = item.coverUrl ?? item.image?.url;
          return (
            <a key={item.id} className="product-card" href={`/${locale}/${base}/${item.slug}`}>
              <div className="product-media">
                {image ? <img src={image} alt={item.image?.alt || item.name || item.title || ''} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
              </div>
              <div className="product-body">
                <h2>{item.name ?? item.title}</h2>
                {item.summary || item.description ? <p>{item.summary ?? item.description}</p> : null}
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
