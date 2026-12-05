import type { Metadata } from 'next';
import { ServicesCatalog, type ServiceListItem } from '@/components/public/services-catalog';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  return localeMeta(safeLocale, '/services', safeLocale === 'ar' ? 'الخدمات' : 'Services');
}

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const payload = await apiGet<{ items: ServiceListItem[] }>(`/public/services?locale=${safeLocale}&pageSize=100`);
  return <ServicesCatalog locale={safeLocale} items={payload?.items ?? []} />;
}
