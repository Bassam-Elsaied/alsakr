import type { Metadata } from 'next';
import { ProjectsCatalog, type ProjectListItem } from '@/components/public/projects-catalog';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  return localeMeta(safeLocale, '/previous-work', safeLocale === 'ar' ? 'أعمال سابقة' : 'Previous work');
}

export default async function PreviousWorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const payload = await apiGet<{ items: ProjectListItem[] }>(`/public/previous-work?locale=${safeLocale}&pageSize=100`);
  return <ProjectsCatalog locale={safeLocale} kind="previous-work" items={payload?.items ?? []} />;
}
