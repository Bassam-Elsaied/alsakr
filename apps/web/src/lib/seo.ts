import type { Metadata } from 'next';

export function localeMeta(locale: 'ar' | 'en', path: string, title: string, description?: string): Metadata {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  const route = suffix === '/' ? '' : suffix;
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${route}`,
      languages: {
        ar: `/ar${route}`,
        en: `/en${route}`,
        'x-default': `/ar${route}`,
      },
    },
    openGraph: {
      title,
      description,
      url: `/${locale}${route}`,
      locale: locale === 'ar' ? 'ar' : 'en',
      alternateLocale: locale === 'ar' ? 'en' : 'ar',
      type: 'website',
      images: [{ url: '/brand/og.png', width: 1200, height: 630, alt: 'ALSAKR' }],
    },
  };
}

export function publicOrigin(): string {
  const value = process.env.PUBLIC_BASE_URL?.trim();
  if (!value) return 'http://localhost:3000';
  return value.replace(/\/$/, '');
}
