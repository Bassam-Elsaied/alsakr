import { ImageOff } from 'lucide-react';

type Album = {
  id: string;
  slug: string;
  title?: string;
  description?: string;
  coverUrl?: string | null;
  images?: { url: string; alt: string }[];
};

export function GalleryIndex({ locale, albums }: { locale: 'ar' | 'en'; albums: Album[] }) {
  const ar = locale === 'ar';
  return (
    <section className="section gallery-index">
      <div className="container-page">
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href={`/${locale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
          <span aria-hidden="true">/</span>
          <span>{ar ? 'معرض الصور' : 'Gallery'}</span>
        </nav>
        <div className="gallery-intro">
          <div className="gallery-kicker">
            <i aria-hidden="true" />
            {ar ? 'من المعرض' : 'From the gallery'}
          </div>
          <h1>{ar ? 'معرض الصور' : 'Gallery'}</h1>
        </div>
        {albums.length === 0 ? <p className="empty-state">{ar ? 'لا يوجد محتوى منشور بعد.' : 'Nothing has been published yet.'}</p> : null}
        <div className="gallery-index-grid">
          {albums.map((album) => {
            const title = album.title || album.slug;
            const image = album.coverUrl || album.images?.[0]?.url;
            const count = album.images?.length ?? (image ? 1 : 0);
            return (
              <a key={album.id} className="gallery-index-card" href={`/${locale}/gallery/${encodeURIComponent(album.slug)}`}>
                <span className="gallery-index-photo">
                  {image ? <img src={image} alt={album.images?.[0]?.alt || title} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
                </span>
                <span className="gallery-index-copy">
                  {count ? <span>{photoLabel(count, ar)}</span> : null}
                  <strong>{title}</strong>
                  {album.description ? <p>{album.description}</p> : null}
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function photoLabel(count: number, ar: boolean) {
  if (ar) {
    if (count === 1) return 'صورة واحدة';
    if (count === 2) return 'صورتان';
    return `${count} صور`;
  }
  return `${count} photo${count === 1 ? '' : 's'}`;
}
