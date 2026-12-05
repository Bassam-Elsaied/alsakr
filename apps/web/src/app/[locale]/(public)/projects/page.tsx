import type { Metadata } from 'next';
import { ProjectsCatalog, type ProjectListItem } from '@/components/public/projects-catalog';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  return localeMeta(safeLocale, '/projects', safeLocale === 'ar' ? 'المشروعات' : 'Projects');
}

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const payload = await apiGet<{ items: ProjectListItem[] }>(`/public/projects?locale=${safeLocale}&pageSize=100`);
  return <ProjectsCatalog locale={safeLocale} items={payload?.items ?? []} />;
}
