export type EntityName = 'page' | 'category' | 'product' | 'service' | 'project' | 'album';

export type FieldSpec = {
  draft: string;
  published: string;
  required?: boolean;
  rich?: boolean;
};

export type EntityConfig = {
  parent: string;
  translation: string;
  fk: string;
  compound: string;
  fields: FieldSpec[];
  orderBy: Record<string, 'asc' | 'desc'>;
  searchable: string[];
  path: (parent: Record<string, unknown>, slug: string) => string | null;
  media?: { delegate: string; fk: string; primary?: boolean };
};

export const ENTITIES: Record<EntityName, EntityConfig> = {
  page: {
    parent: 'page',
    translation: 'pageTranslation',
    fk: 'pageId',
    compound: 'pageId_locale',
    orderBy: { key: 'asc' },
    searchable: ['title', 'slug'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'title', published: 'publishedTitle', required: true },
      { draft: 'body', published: 'publishedBody', required: true, rich: true },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (parent) => {
      if (parent.key === 'about') return '/about';
      if (parent.key === 'privacy') return '/privacy';
      if (parent.key === 'contact') return '/contact';
      return null;
    },
  },
  category: {
    parent: 'category',
    translation: 'categoryTranslation',
    fk: 'categoryId',
    compound: 'categoryId_locale',
    orderBy: { sortOrder: 'asc' },
    searchable: ['name', 'slug'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'name', published: 'publishedName', required: true },
      { draft: 'description', published: 'publishedDescription' },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (_parent, slug) => `/products?category=${encodeURIComponent(slug)}`,
  },
  product: {
    parent: 'product',
    translation: 'productTranslation',
    fk: 'productId',
    compound: 'productId_locale',
    orderBy: { sortOrder: 'asc' },
    searchable: ['name', 'slug', 'summary'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'name', published: 'publishedName', required: true },
      { draft: 'summary', published: 'publishedSummary' },
      { draft: 'description', published: 'publishedDescription', required: true, rich: true },
      { draft: 'specs', published: 'publishedSpecs' },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (_parent, slug) => `/products/${slug}`,
    media: { delegate: 'productMedia', fk: 'productId', primary: true },
  },
  service: {
    parent: 'service',
    translation: 'serviceTranslation',
    fk: 'serviceId',
    compound: 'serviceId_locale',
    orderBy: { sortOrder: 'asc' },
    searchable: ['name', 'slug', 'summary'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'name', published: 'publishedName', required: true },
      { draft: 'summary', published: 'publishedSummary' },
      { draft: 'body', published: 'publishedBody', required: true, rich: true },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (_parent, slug) => `/services/${slug}`,
    media: { delegate: 'serviceMedia', fk: 'serviceId', primary: true },
  },
  project: {
    parent: 'project',
    translation: 'projectTranslation',
    fk: 'projectId',
    compound: 'projectId_locale',
    orderBy: { sortOrder: 'asc' },
    searchable: ['title', 'slug', 'summary'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'title', published: 'publishedTitle', required: true },
      { draft: 'summary', published: 'publishedSummary' },
      { draft: 'body', published: 'publishedBody', required: true, rich: true },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (parent, slug) =>
      parent.kind === 'PREVIOUS_WORK' ? `/previous-work/${slug}` : `/projects/${slug}`,
    media: { delegate: 'projectMedia', fk: 'projectId', primary: true },
  },
  album: {
    parent: 'album',
    translation: 'albumTranslation',
    fk: 'albumId',
    compound: 'albumId_locale',
    orderBy: { sortOrder: 'asc' },
    searchable: ['title', 'slug'],
    fields: [
      { draft: 'slug', published: 'publishedSlug', required: true },
      { draft: 'title', published: 'publishedTitle', required: true },
      { draft: 'description', published: 'publishedDescription' },
      { draft: 'seoTitle', published: 'publishedSeoTitle' },
      { draft: 'seoDescription', published: 'publishedSeoDescription' },
    ],
    path: (_parent, slug) => `/gallery/${slug}`,
    media: { delegate: 'albumMedia', fk: 'albumId' },
  },
};

export function entityTags(name: EntityName, locale: string, slug: string, previous?: string | null): string[] {
  const tags = [`home:${locale}`, `catalog:${locale}`, `${name}:${locale}:${slug}`];
  if (previous && previous !== slug) tags.push(`${name}:${locale}:${previous}`);
  return tags;
}
