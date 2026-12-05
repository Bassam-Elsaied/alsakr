import type { Metadata } from 'next';
import { aboutPageText, parsePrivacyPage } from '@alsakr/contracts';
import { notFound } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

export async function cmsMetadata(locale: 'ar' | 'en', pageKey: string, path: string): Promise<Metadata> {
  const page = await apiGet<{ title: string; body: string; seoDescription?: string | null }>(`/public/pages/${pageKey}?locale=${locale}`);
  const body = page?.body ?? '';
  const storedSeo = page?.seoDescription?.trim() ?? '';
  const demoSeo = storedSeo === 'نص خصوصية تجريبي وليس سياسة قانونية معتمدة.' || storedSeo === 'Demo privacy text. This is not an approved legal policy.';
  const text = pageKey === 'privacy' ? parsePrivacyPage(body, locale).lead : aboutPageText(body);
  const description = (demoSeo ? '' : storedSeo) || text.slice(0, 160);
  return localeMeta(locale, path, page?.title ?? pageKey, description || undefined);
}

export async function CmsPage({ locale, pageKey }: { locale: 'ar' | 'en'; pageKey: string }) {
  const page = await apiGet<{ title: string; body: string }>(`/public/pages/${pageKey}?locale=${locale}`);
  if (!page) notFound();
  return (
    <article className="container-page page-intro">
      <div className="gold-rule" />
      <h1 className="display" style={{ marginTop: '0.8rem' }}>{page.title}</h1>
      <div className="prose" style={{ marginTop: '1.25rem' }} dangerouslySetInnerHTML={{ __html: page.body }} />
    </article>
  );
}
