import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AlbumPhotos } from '@/components/public/album-photos';
import { detailMetadata } from '@/components/public/detail';
import { apiGet } from '@/lib/api';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  await followAlbumSlug(safeLocale, slug);
  return detailMetadata(safeLocale, 'albums', slug, '/gallery');
}

export default async function AlbumPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const album = await followAlbumSlug(safeLocale, slug);
  if (!album?.title) notFound();
  const images = album.images ?? [];
  return (
    <article className="section gallery-index">
      <div className="container-page">
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href={`/${safeLocale}`}>{safeLocale === 'ar' ? 'الرئيسية' : 'Home'}</a>
          <span aria-hidden="true">/</span>
          <a href={`/${safeLocale}/gallery`}>{safeLocale === 'ar' ? 'معرض الصور' : 'Gallery'}</a>
          <span aria-hidden="true">/</span>
          <span>{album.title}</span>
        </nav>
        <div className="gallery-intro">
          <div className="gallery-kicker">
            <i aria-hidden="true" />
            {safeLocale === 'ar' ? 'ألبوم' : 'Album'}
          </div>
          <h1>{album.title}</h1>
          {album.description ? <p>{album.description}</p> : null}
        </div>
        {images.length ? <AlbumPhotos locale={safeLocale} title={album.title} images={images} /> : null}
      </div>
    </article>
  );
}

async function followAlbumSlug(locale: 'ar' | 'en', slug: string) {
  const decoded = decodeSlug(slug);
  const album = await apiGet<{ title?: string; description?: string; images?: { url: string; thumbUrl?: string; alt: string }[] }>(
    `/public/albums/${encodeURIComponent(decoded)}?locale=${locale}`,
  );
  if (album?.title) return album;
  const jump = await apiGet<{ newPath?: string }>(
    `/public/redirect?locale=${locale}&path=${encodeURIComponent(`/gallery/${decoded}`)}`,
  );
  if (jump?.newPath) redirect(`/${locale}${jump.newPath}`);
  return null;
}

function decodeSlug(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}
