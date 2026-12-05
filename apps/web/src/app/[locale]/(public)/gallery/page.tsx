import type { Metadata } from 'next';
import { GalleryIndex } from '@/components/public/gallery-index';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  return localeMeta(safeLocale, '/gallery', safeLocale === 'ar' ? 'معرض الصور' : 'Gallery');
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const payload = await apiGet<{ items: { id: string; slug: string; title?: string; description?: string; coverUrl?: string | null; images?: { url: string; alt: string }[] }[] }>(
    `/public/albums?locale=${safeLocale}&pageSize=100`,
  );
  return <GalleryIndex locale={safeLocale} albums={payload?.items ?? []} />;
}
