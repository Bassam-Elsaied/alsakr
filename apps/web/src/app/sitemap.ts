import type { MetadataRoute } from 'next';
import { publicOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type Entry = { path: string; updatedAt?: string | null };

async function localeEntries(base: string, api: string, locale: 'ar' | 'en'): Promise<MetadataRoute.Sitemap> {
  const response = await fetch(`${api}/api/v1/public/sitemap?locale=${locale}`, { next: { revalidate: 300 } }).catch(() => null);
  if (!response?.ok) return [];
  const entries = (await response.json()) as Entry[];
  return entries.flatMap((entry) => {
    if (!entry.path?.startsWith('/')) return [];
    const suffix = entry.path === '/' ? '' : entry.path;
    return [{
      url: `${base}/${locale}${suffix}`,
      lastModified: entry.updatedAt ? new Date(entry.updatedAt) : undefined,
    }];
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicOrigin();
  const api = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001';
  const mapped = (await Promise.all([localeEntries(base, api, 'ar'), localeEntries(base, api, 'en')])).flat();
  const unique = [...new Map(mapped.map((entry) => [entry.url, entry])).values()];
  return unique.length ? unique : [{ url: `${base}/ar` }, { url: `${base}/en` }];
}
