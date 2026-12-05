import type { MetadataRoute } from 'next';
import { publicOrigin } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = publicOrigin();
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/ar/admin', '/en/admin', '/api/'] },
    sitemap: `${base}/sitemap.xml`,
    host: new URL(base).host,
  };
}
