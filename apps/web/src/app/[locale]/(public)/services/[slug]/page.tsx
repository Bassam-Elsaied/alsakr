import type { Metadata } from 'next';
import { Detail, detailMetadata } from '@/components/public/detail';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  return detailMetadata(locale === 'en' ? 'en' : 'ar', 'services', slug, '/services');
}

export default async function ServicePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return <Detail locale={locale === 'en' ? 'en' : 'ar'} path="services" slug={slug} />;
}
