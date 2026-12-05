import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

type Entry = { loc: string; lastmod?: string };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000';
  const api = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001';
  const response = await fetch(`${api}/api/v1/public/sitemap`, { next: { revalidate: 300 } }).catch(() => null);
  const entries = response?.ok ? ((await response.json()) as Entry[]) : [];
  const mapped = entries.map((entry) => ({
    url: `${base}${entry.loc}`,
    lastModified: entry.lastmod ? new Date(entry.lastmod) : undefined,
  }));
  return mapped.length ? mapped : [{ url: `${base}/ar` }, { url: `${base}/en` }];
}
