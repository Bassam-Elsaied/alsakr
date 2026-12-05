import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { aboutPageDefaults, type AboutLogo, type AboutPageCopy } from '@alsakr/contracts';
import { PrismaClient } from '../src/generated/prisma/client.js';

loadDotenv({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

function mediaUrl(storageKey: string) {
  return `/media/${storageKey}/w960.webp`;
}

function logosFrom(content: unknown): AboutLogo[] {
  if (!content || typeof content !== 'object' || !('brandLogos' in content)) return [];
  const list = (content as { brandLogos?: unknown }).brandLogos;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { name?: unknown; imageUrl?: unknown };
    if (typeof row.name !== 'string' || typeof row.imageUrl !== 'string' || !row.imageUrl.startsWith('/')) return [];
    return [{ name: row.name, imageUrl: row.imageUrl, imageAlt: row.name }];
  }).slice(0, 18);
}

const page = await prisma.page.findFirst({ where: { key: 'about' } });
if (!page) throw new Error('about page missing');

const [categoryCount, productCount, serviceCount, heroRows, photos, projectShot] = await Promise.all([
  prisma.category.count({ where: { archivedAt: null, parentId: null, translations: { some: { status: 'PUBLISHED' } } } }),
  prisma.product.count({ where: { archivedAt: null, translations: { some: { status: 'PUBLISHED' } } } }),
  prisma.service.count({ where: { archivedAt: null, translations: { some: { status: 'PUBLISHED' } } } }),
  prisma.homeSectionTranslation.findMany({ where: { status: 'PUBLISHED', section: { type: 'hero' } } }),
  prisma.productMedia.findMany({
    where: { media: { status: 'READY' } },
    include: { media: true },
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    take: 2,
  }),
  prisma.projectMedia.findFirst({ where: { media: { status: 'READY' } }, include: { media: true }, orderBy: { sortOrder: 'asc' } }),
]);

const heroImage = photos[0] ? mediaUrl(photos[0].media.storageKey) : '';
const storyImage = photos[1] ? mediaUrl(photos[1].media.storageKey) : heroImage;
const projectImage = projectShot ? mediaUrl(projectShot.media.storageKey) : '';

for (const locale of ['ar', 'en'] as const) {
  const copy: AboutPageCopy = aboutPageDefaults(locale);
  const ownLogos = logosFrom(heroRows.find((row) => row.locale === locale)?.publishedContent);
  const fallbackLogos = ownLogos.length ? ownLogos : logosFrom(heroRows[0]?.publishedContent);
  copy.heroImageUrl = heroImage;
  copy.storyImageUrl = storyImage;
  copy.logos = fallbackLogos;
  const values = [String(categoryCount), String(productCount), String(fallbackLogos.length || copy.stats[2]?.value || ''), String(serviceCount)];
  copy.stats = copy.stats.map((item, index) => ({ ...item, value: values[index] || item.value }));
  if (copy.links[0] && heroImage) copy.links[0] = { ...copy.links[0], imageUrl: heroImage, imageAlt: copy.links[0].title };
  if (copy.links[1] && storyImage) copy.links[1] = { ...copy.links[1], imageUrl: storyImage, imageAlt: copy.links[1].title };
  if (copy.links[2] && projectImage) copy.links[2] = { ...copy.links[2], imageUrl: projectImage, imageAlt: copy.links[2].title };
  const body = JSON.stringify(copy);
  await prisma.pageTranslation.update({
    where: { pageId_locale: { pageId: page.id, locale } },
    data: { body, publishedBody: body, status: 'PUBLISHED', publishedAt: new Date() },
  });
}

console.log(JSON.stringify({ categoryCount, productCount, serviceCount, heroImage, logos: logosFrom(heroRows[0]?.publishedContent).length }));
await prisma.$disconnect();
