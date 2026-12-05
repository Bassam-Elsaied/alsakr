import { formatPrice, type Locale } from '@alsakr/contracts';

const internal = () => process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001';

export async function apiGet<T>(path: string, tags: string[] = []): Promise<T | null> {
  const response = await fetch(`${internal()}/api/v1${path}`, {
    headers: { accept: 'application/json' },
    next: process.env.APP_ENV === 'production' ? { revalidate: 60, tags } : { revalidate: 0 },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${response.status} ${path}`);
  return (await response.json()) as T;
}

export function money(price: { amount: string; currency: string } | null, locale: Locale): string | null {
  if (!price) return null;
  return formatPrice(price.amount, price.currency, locale);
}

export type Settings = {
  companyName: string;
  greeting: string;
  offlineMessage: string;
  footerNote: string;
  defaultCurrency: string;
  timezone: string;
  leaveMessageEnabled: boolean;
  mapUrl: string | null;
  logoUrl: string;
  channels: { kind: string; value: string }[];
  socialLinks: { network: string; url: string }[];
  hours: { weekday: number; startMinute: number | null; endMinute: number | null; closed: boolean }[];
  navigation?: { id: string; href: string; label: string; children: { id: string; href: string; label: string }[] }[];
};

export type HeroSlide = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageUrl?: string;
  imageAlt?: string;
  logoUrl?: string;
  logoAlt?: string;
};

export type HeroBrand = { name: string; imageUrl?: string };
export type HeroTile = { title: string; href: string; imageUrl: string };

export type HomeContent = {
  eyebrow?: string;
  title?: string;
  body?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  brands?: string[];
  brandLogos?: HeroBrand[];
  tiles?: HeroTile[];
  slides?: HeroSlide[];
  limit?: number;
  productIds?: string[];
  serviceIds?: string[];
  projectIds?: string[];
  albumIds?: string[];
};

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  categoryName?: string | null;
  categorySlug?: string | null;
  price: { amount: string; currency: string } | null;
  image: { url: string; alt: string } | null;
  description?: string;
  specs?: { label: string; value: string }[];
  images?: { url: string; thumbUrl: string; alt: string }[];
  related?: ProductCard[];
};

export type HomePayload = {
  settings: Settings;
  sections: { id: string; type: string; content: HomeContent | null; products?: ProductCard[] }[];
  featuredProducts: ProductCard[];
  services: { id: string; slug: string; name: string; summary: string; publishedAt?: string | null; image: { url: string; alt: string } | null }[];
  projects: { id: string; kind: string; slug: string; title: string; summary: string; image: { url: string; alt: string } | null }[];
  albums: { id: string; slug: string; title: string; description: string; coverUrl: string | null; images?: { url: string; fullUrl?: string; alt: string }[] }[];
};
