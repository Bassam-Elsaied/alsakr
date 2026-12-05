import { Injectable } from '@nestjs/common';
import type { Locale } from '@alsakr/contracts';
import { PrismaService } from '../../prisma/prisma.service.js';

type Price = { amount: string; currency: string } | null;

@Injectable()
export class PublicContentService {
  constructor(private readonly prisma: PrismaService) {}

  async settings(locale: Locale) {
    const settings = await this.prisma.companySettings.findUnique({
      where: { id: 'default' },
      include: {
        translations: true,
        channels: { where: { enabled: true }, orderBy: { sortOrder: 'asc' } },
        socialLinks: { where: { enabled: true }, orderBy: { sortOrder: 'asc' } },
        hours: { orderBy: [{ weekday: 'asc' }, { sortOrder: 'asc' }] },
        logoMedia: true,
      },
    });
    const translation = settings?.translations.find((item) => item.locale === locale);
    const logo = settings?.logoMedia?.status === 'READY' ? settings.logoMedia : null;
    return {
      companyName: translation?.companyName ?? 'ALSAKR',
      greeting: translation?.greeting ?? '',
      offlineMessage: translation?.offlineMessage ?? '',
      footerNote: translation?.footerNote ?? '',
      defaultCurrency: (settings?.defaultCurrency ?? 'EGP').trim(),
      timezone: settings?.timezone ?? 'Africa/Cairo',
      leaveMessageEnabled: settings?.leaveMessageEnabled ?? true,
      presencePolicy: settings?.presencePolicy ?? 'CONNECTION_ONLY',
      mapUrl: settings?.mapUrl ?? null,
      logoUrl: logo ? `/media/${logo.storageKey}/w960.webp` : '/brand/logo.webp',
      channels: (settings?.channels ?? []).map((channel) => ({
        kind: channel.kind,
        value: channel.value,
      })),
      socialLinks: (settings?.socialLinks ?? []).map((link) => ({
        network: link.network,
        url: link.url,
      })),
      hours: (settings?.hours ?? []).map((hour) => ({
        weekday: hour.weekday,
        startMinute: hour.startMinute,
        endMinute: hour.endMinute,
        closed: hour.closed,
      })),
      navigation: await this.navigation(locale),
    };
  }

  private async navigation(locale: Locale) {
    const rows = await this.prisma.navItem.findMany({
      where: { enabled: true },
      orderBy: [{ sortOrder: 'asc' }, { labelEn: 'asc' }],
    });
    const categoryHref = (href: string) => href.includes('category=');
    const pages = rows.filter((row) => {
      if (categoryHref(row.href)) return false;
      if (!row.parentId) {
        const children = rows.filter((child) => child.parentId === row.id);
        if (children.length > 0 && children.every((child) => categoryHref(child.href))) return false;
      }
      return true;
    });
    const label = (row: { labelAr: string; labelEn: string }) => (locale === 'ar' ? row.labelAr : row.labelEn);
    return pages
      .filter((row) => !row.parentId)
      .map((row) => ({
        id: row.id,
        href: row.href,
        label: label(row),
        children: pages
          .filter((child) => child.parentId === row.id)
          .map((child) => ({ id: child.id, href: child.href, label: label(child) })),
      }));
  }

  async home(locale: Locale) {
    const [settings, sections] = await Promise.all([
      this.settings(locale),
      this.prisma.homeSection.findMany({
        where: { enabled: true, translations: { some: { locale, status: 'PUBLISHED' } } },
        orderBy: { sortOrder: 'asc' },
        include: { translations: { where: { locale, status: 'PUBLISHED' } } },
      }),
    ]);
    const published = sections.map((section) => ({
      id: section.id,
      type: section.type,
      content: section.translations[0]?.publishedContent ?? null,
    }));
    const withProducts = await Promise.all(published.map(async (section) => (
      section.type === 'featured_products'
        ? { ...section, products: await this.sectionProducts(locale, section.content) }
        : section
    )));
    const featuredBand = withProducts.find((section) => 'products' in section);
    const featuredProducts = featuredBand && 'products' in featuredBand ? featuredBand.products : [];
    const services = await this.sectionServices(locale, published.find((section) => section.type === 'services')?.content);
    const projects = await this.sectionProjects(locale, published.find((section) => section.type === 'projects')?.content);
    const albums = await this.sectionAlbums(locale, published.find((section) => section.type === 'gallery')?.content);
    return {
      settings,
      sections: withProducts,
      featuredProducts,
      services,
      projects,
      albums,
    };
  }

  async page(locale: Locale, key: string) {
    const page = await this.prisma.page.findFirst({
      where: { key, archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
      include: { translations: { where: { locale, status: 'PUBLISHED' } } },
    });
    const translation = page?.translations[0];
    if (!page || !translation?.publishedTitle || !translation.publishedBody) return null;
    return {
      id: page.id,
      key: page.key,
      title: translation.publishedTitle,
      body: translation.publishedBody,
      seoTitle: translation.publishedSeoTitle,
      seoDescription: translation.publishedSeoDescription,
    };
  }

  async products(locale: Locale, query: ListQuery & { featured?: boolean; category?: string; sort?: string }) {
    const where = publishedWhere(locale, query.q, ['publishedName', 'publishedSlug', 'publishedSummary']);
    if (query.featured) where.featured = true;
    if (query.category) {
      const match = {
        archivedAt: null,
        translations: { some: { locale, status: 'PUBLISHED' as const, publishedSlug: query.category } },
      };
      Object.assign(where, {
        AND: [{ OR: [{ category: match }, { category: { archivedAt: null, parent: match } }] }],
      });
    }
    const orderBy =
      query.sort === 'price_asc'
        ? { price: 'asc' as const }
        : query.sort === 'price_desc'
          ? { price: 'desc' as const }
          : query.sort === 'newest'
            ? { createdAt: 'desc' as const }
            : { sortOrder: 'asc' as const };
    return this.paginate(this.prisma.product, where, orderBy, query, (row) => this.mapProduct(row, locale), {
      media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
      category: { include: { translations: { where: { locale, status: 'PUBLISHED' } } } },
    });
  }

  async product(locale: Locale, slug: string) {
    const row = await this.prisma.product.findFirst({
      where: {
        archivedAt: null,
        translations: { some: { locale, status: 'PUBLISHED', publishedSlug: slug } },
      },
      include: productInclude(locale),
    });
    if (!row?.translations[0]?.publishedName) return null;
    return { ...this.mapProduct(row, locale, true), related: await this.relatedProducts(locale, row.id, row.categoryId) };
  }

  private async relatedProducts(locale: Locale, productId: string, categoryId: string | null) {
    if (!categoryId) return [];
    const rows = await this.prisma.product.findMany({
      where: {
        archivedAt: null,
        categoryId,
        id: { not: productId },
        translations: { some: { locale, status: 'PUBLISHED' } },
      },
      include: productInclude(locale),
      take: 8,
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }],
    });
    return rows.map((item) => this.mapProduct(item, locale));
  }

  async categories(locale: Locale) {
    const [rows, counts] = await Promise.all([
      this.prisma.category.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        orderBy: { sortOrder: 'asc' },
        include: { translations: { where: { locale, status: 'PUBLISHED' } } },
      }),
      this.prisma.product.groupBy({
        by: ['categoryId'],
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        _count: { _all: true },
      }),
    ]);
    const direct = new Map<string, number>();
    for (const row of counts) {
      if (row.categoryId) direct.set(row.categoryId, row._count._all);
    }
    const items = rows.flatMap((row) => {
      const translation = row.translations[0];
      if (!translation?.publishedName || !translation.publishedSlug) return [];
      return [{ id: row.id, parentId: row.parentId, slug: translation.publishedSlug, name: translation.publishedName, description: translation.publishedDescription ?? '' }];
    });
    const rollup = (id: string, trail = new Set<string>()): number => {
      if (trail.has(id)) return 0;
      const next = new Set(trail);
      next.add(id);
      const children = items.filter((item) => item.parentId === id);
      return (direct.get(id) ?? 0) + children.reduce((sum, child) => sum + rollup(child.id, next), 0);
    };
    return items.map((item) => ({ ...item, productCount: rollup(item.id) }));
  }

  async services(locale: Locale, query: ListQuery & { featured?: boolean }) {
    const where = publishedWhere(locale, query.q, ['publishedName', 'publishedSlug']);
    if (query.featured) where.featured = true;
    return this.paginate(this.prisma.service, where, { sortOrder: 'asc' }, query, (row) => ({
      id: row.id,
      slug: row.translations[0]?.publishedSlug,
      name: row.translations[0]?.publishedName,
      summary: row.translations[0]?.publishedSummary ?? '',
      publishedAt: row.translations[0]?.publishedAt ?? null,
      image: primaryImage(row.media, locale),
    }), mediaInclude);
  }

  async service(locale: Locale, slug: string) {
    const row = await this.prisma.service.findFirst({
      where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED', publishedSlug: slug } } },
      include: {
        translations: { where: { locale, status: 'PUBLISHED' } },
        media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
      },
    });
    const translation = row?.translations[0];
    if (!row || !translation?.publishedName || !translation.publishedSlug || !translation.publishedBody) return null;
    return {
      id: row.id,
      slug: translation.publishedSlug,
      name: translation.publishedName,
      summary: translation.publishedSummary ?? '',
      body: translation.publishedBody,
      seoTitle: translation.publishedSeoTitle,
      seoDescription: translation.publishedSeoDescription,
      images: gallery(row.media, locale),
    };
  }

  async projects(locale: Locale, query: ListQuery & { kind?: 'PROJECT' | 'PREVIOUS_WORK' }) {
    const where = publishedWhere(locale, query.q, ['publishedTitle', 'publishedSlug']);
    if (query.kind) where.kind = query.kind;
    return this.paginate(this.prisma.project, where, { sortOrder: 'asc' }, query, (row) => ({
      id: row.id,
      kind: row.kind,
      slug: row.translations[0]?.publishedSlug,
      title: row.translations[0]?.publishedTitle,
      summary: row.translations[0]?.publishedSummary ?? '',
      year: row.year,
      location: row.location,
      image: primaryImage(row.media, locale),
    }), mediaInclude);
  }

  async project(locale: Locale, slug: string, kind: 'PROJECT' | 'PREVIOUS_WORK') {
    const row = await this.prisma.project.findFirst({
      where: {
        kind,
        archivedAt: null,
        translations: { some: { locale, status: 'PUBLISHED', publishedSlug: slug } },
      },
      include: {
        translations: { where: { locale, status: 'PUBLISHED' } },
        media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
      },
    });
    const translation = row?.translations[0];
    if (!row || !translation?.publishedTitle || !translation.publishedSlug || !translation.publishedBody) return null;
    return {
      id: row.id,
      kind: row.kind,
      slug: translation.publishedSlug,
      title: translation.publishedTitle,
      summary: translation.publishedSummary ?? '',
      body: translation.publishedBody,
      year: row.year,
      location: row.location,
      seoTitle: translation.publishedSeoTitle,
      seoDescription: translation.publishedSeoDescription,
      images: gallery(row.media, locale),
    };
  }

  async albums(locale: Locale, query: ListQuery) {
    const where = publishedWhere(locale, query.q, ['publishedTitle', 'publishedSlug']);
    return this.paginate(this.prisma.album, where, { sortOrder: 'asc' }, query, (row) => ({
      id: row.id,
      slug: row.translations[0]?.publishedSlug,
      title: row.translations[0]?.publishedTitle,
      description: row.translations[0]?.publishedDescription ?? '',
      coverUrl: row.coverMedia?.status === 'READY' ? `/media/${row.coverMedia.storageKey}/w960.webp` : primaryImage(row.media, locale)?.url ?? null,
      images: albumThumbs(row.media, locale),
    }), {
      media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
      coverMedia: true,
    });
  }

  async album(locale: Locale, slug: string) {
    const row = await this.prisma.album.findFirst({
      where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED', publishedSlug: slug } } },
      include: {
        translations: { where: { locale, status: 'PUBLISHED' } },
        coverMedia: true,
        media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
      },
    });
    const translation = row?.translations[0];
    if (!row || !translation?.publishedTitle || !translation.publishedSlug) return null;
    return {
      id: row.id,
      slug: translation.publishedSlug,
      title: translation.publishedTitle,
      description: translation.publishedDescription ?? '',
      seoTitle: translation.publishedSeoTitle,
      seoDescription: translation.publishedSeoDescription,
      images: gallery(row.media, locale),
    };
  }

  async redirect(locale: Locale, oldPath: string) {
    return this.prisma.seoRedirect.findUnique({ where: { locale_oldPath: { locale, oldPath } } });
  }

  async sitemap(locale: Locale) {
    const [pages, products, services, projects, albums] = await Promise.all([
      this.prisma.page.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: { translations: { where: { locale, status: 'PUBLISHED' } } },
      }),
      this.prisma.product.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: { translations: { where: { locale, status: 'PUBLISHED' }, select: { publishedSlug: true, publishedAt: true } } },
      }),
      this.prisma.service.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: { translations: { where: { locale, status: 'PUBLISHED' }, select: { publishedSlug: true, publishedAt: true } } },
      }),
      this.prisma.project.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: { translations: { where: { locale, status: 'PUBLISHED' }, select: { publishedSlug: true, publishedAt: true } } },
      }),
      this.prisma.album.findMany({
        where: { archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: { translations: { where: { locale, status: 'PUBLISHED' }, select: { publishedSlug: true, publishedAt: true } } },
      }),
    ]);
    const paths: { path: string; updatedAt: Date | null }[] = [{ path: '/', updatedAt: null }, { path: '/products', updatedAt: null }, { path: '/services', updatedAt: null }, { path: '/projects', updatedAt: null }, { path: '/previous-work', updatedAt: null }, { path: '/gallery', updatedAt: null }, { path: '/contact', updatedAt: null }];
    for (const page of pages) {
      const key = page.key;
      const path = key === 'about' ? '/about' : key === 'privacy' ? '/privacy' : key === 'contact' ? '/contact' : null;
      if (path) paths.push({ path, updatedAt: page.translations[0]?.publishedAt ?? null });
    }
    for (const row of products) {
      const slug = row.translations[0]?.publishedSlug;
      if (slug) paths.push({ path: `/products/${slug}`, updatedAt: row.translations[0]?.publishedAt ?? null });
    }
    for (const row of services) {
      const slug = row.translations[0]?.publishedSlug;
      if (slug) paths.push({ path: `/services/${slug}`, updatedAt: row.translations[0]?.publishedAt ?? null });
    }
    for (const row of projects) {
      const slug = row.translations[0]?.publishedSlug;
      if (!slug) continue;
      paths.push({
        path: row.kind === 'PREVIOUS_WORK' ? `/previous-work/${slug}` : `/projects/${slug}`,
        updatedAt: row.translations[0]?.publishedAt ?? null,
      });
    }
    for (const row of albums) {
      const slug = row.translations[0]?.publishedSlug;
      if (slug) paths.push({ path: `/gallery/${slug}`, updatedAt: row.translations[0]?.publishedAt ?? null });
    }
    return paths;
  }

  private async sectionServices(locale: Locale, content: unknown) {
    const ids = idList(content, 'serviceIds');
    if (ids.length) {
      const rows = await this.prisma.service.findMany({
        where: { id: { in: ids }, archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: {
          translations: { where: { locale, status: 'PUBLISHED' as const } },
          media: { orderBy: { sortOrder: 'asc' as const }, include: { media: { include: { translations: true } } } },
        },
      });
      const order = new Map(ids.map((id, index) => [id, index]));
      return rows
        .map((row) => ({
          id: row.id,
          slug: row.translations[0]?.publishedSlug,
          name: row.translations[0]?.publishedName,
          summary: row.translations[0]?.publishedSummary ?? '',
          publishedAt: row.translations[0]?.publishedAt ?? null,
          image: primaryImage(row.media, locale),
        }))
        .filter((item) => item.slug && item.name)
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    const page = await this.services(locale, { page: 1, pageSize: contentLimit(content, 6), featured: true });
    return page.items;
  }

  private async sectionProjects(locale: Locale, content: unknown) {
    const ids = idList(content, 'projectIds');
    if (ids.length) {
      const rows = await this.prisma.project.findMany({
        where: { id: { in: ids }, archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: {
          translations: { where: { locale, status: 'PUBLISHED' as const } },
          media: { orderBy: { sortOrder: 'asc' as const }, include: { media: { include: { translations: true } } } },
        },
      });
      const order = new Map(ids.map((id, index) => [id, index]));
      return rows
        .map((row) => ({
          id: row.id,
          kind: row.kind,
          slug: row.translations[0]?.publishedSlug,
          title: row.translations[0]?.publishedTitle,
          summary: row.translations[0]?.publishedSummary ?? '',
          year: row.year,
          location: row.location,
          image: primaryImage(row.media, locale),
        }))
        .filter((item) => item.slug && item.title)
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    const page = await this.projects(locale, { page: 1, pageSize: contentLimit(content, 6), kind: 'PROJECT' });
    return page.items;
  }

  private async sectionAlbums(locale: Locale, content: unknown) {
    const ids = idList(content, 'albumIds');
    if (ids.length) {
      const rows = await this.prisma.album.findMany({
        where: { id: { in: ids }, archivedAt: null, translations: { some: { locale, status: 'PUBLISHED' } } },
        include: {
          translations: { where: { locale, status: 'PUBLISHED' as const } },
          coverMedia: true,
          media: { orderBy: { sortOrder: 'asc' as const }, include: { media: { include: { translations: true } } } },
        },
      });
      const order = new Map(ids.map((id, index) => [id, index]));
      return rows
        .map((row) => ({
          id: row.id,
          slug: row.translations[0]?.publishedSlug,
          title: row.translations[0]?.publishedTitle,
          description: row.translations[0]?.publishedDescription ?? '',
          coverUrl: row.coverMedia?.status === 'READY' ? `/media/${row.coverMedia.storageKey}/w960.webp` : primaryImage(row.media, locale)?.url ?? null,
          images: albumThumbs(row.media, locale),
        }))
        .filter((item) => item.slug && item.title)
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    const page = await this.albums(locale, { page: 1, pageSize: contentLimit(content, 6) });
    return page.items;
  }

  private async sectionProducts(locale: Locale, content: unknown) {
    const ids = productIdsOf(content);
    if (ids.length) {
      const rows = await this.prisma.product.findMany({
        where: {
          id: { in: ids },
          archivedAt: null,
          translations: { some: { locale, status: 'PUBLISHED' } },
        },
        include: productInclude(locale),
      });
      const order = new Map(ids.map((id, index) => [id, index]));
      return rows
        .map((row) => this.mapProduct(row, locale))
        .filter((item) => item.name)
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    const page = await this.products(locale, { page: 1, pageSize: sectionLimit(content), featured: true });
    return page.items;
  }

  private mapProduct(row: ProductRow, locale: Locale, detailed = false) {
    const translation = row.translations[0];
    const card = {
      id: row.id,
      slug: translation?.publishedSlug ?? '',
      name: translation?.publishedName ?? '',
      summary: translation?.publishedSummary ?? '',
      price: priceOf(row),
      categoryName: row.category?.translations[0]?.publishedName ?? null,
      categorySlug: row.category?.translations[0]?.publishedSlug ?? null,
      image: primaryImage(row.media, locale),
    };
    if (!detailed) return card;
    return {
      ...card,
      description: translation?.publishedDescription ?? '',
      specs: Array.isArray(translation?.publishedSpecs) ? translation.publishedSpecs : [],
      seoTitle: translation?.publishedSeoTitle ?? null,
      seoDescription: translation?.publishedSeoDescription ?? null,
      images: gallery(row.media, locale),
    };
  }

  private async paginate(
    delegate: object,
    where: Record<string, unknown>,
    orderBy: unknown,
    query: ListQuery,
    map: (row: CatalogRow) => unknown,
    include: Record<string, unknown>,
  ) {
    const model = delegate as {
      count: (args: { where: unknown }) => Promise<number>;
      findMany: (args: Record<string, unknown>) => Promise<CatalogRow[]>;
    };
    const skip = (query.page - 1) * query.pageSize;
    const locale = (where.translations as { some: { locale: Locale } }).some.locale;
    const [total, rows] = await Promise.all([
      model.count({ where }),
      model.findMany({
        where,
        orderBy,
        skip,
        take: query.pageSize,
        include: {
          translations: { where: { locale, status: 'PUBLISHED' } },
          ...include,
        },
      }),
    ]);
    return { items: rows.map((row) => map(row)), page: query.page, pageSize: query.pageSize, total };
  }
}

type ListQuery = { page: number; pageSize: number; q?: string };

type MediaLink = {
  isPrimary?: boolean;
  media: { status: string; storageKey: string; translations: { locale: string; alt: string }[] };
};

type CatalogRow = ProductRow & {
  kind?: string;
  year?: number | null;
  location?: string | null;
  coverMedia?: { status: string; storageKey: string } | null;
};

type ProductRow = {
  id: string;
  showPrice: boolean;
  price: { toString(): string } | null;
  currency: string;
  translations: { publishedSlug: string | null; publishedName: string | null; publishedTitle?: string | null; publishedSummary: string | null; publishedDescription?: string | null; publishedSpecs?: unknown; publishedSeoTitle?: string | null; publishedSeoDescription?: string | null; publishedAt?: Date | null }[];
  media: MediaLink[];
  category?: { translations: { publishedName: string | null; publishedSlug: string | null }[] } | null;
};

const mediaInclude = {
  media: { orderBy: { sortOrder: 'asc' }, include: { media: { include: { translations: true } } } },
};

function publishedWhere(locale: Locale, q: string | undefined, fields: string[]) {
  const some: Record<string, unknown> = { locale, status: 'PUBLISHED' };
  if (q) {
    some.OR = fields.map((field) => ({ [field]: { contains: q, mode: 'insensitive' } }));
  }
  return { archivedAt: null, translations: { some } } as unknown as Record<string, unknown> & {
    translations: { some: { locale: Locale } };
    featured?: boolean;
    kind?: string;
    category?: unknown;
  };
}

function productInclude(locale: Locale) {
  return {
    translations: { where: { locale, status: 'PUBLISHED' as const } },
    category: { include: { translations: { where: { locale, status: 'PUBLISHED' as const } } } },
    media: { orderBy: { sortOrder: 'asc' as const }, include: { media: { include: { translations: true } } } },
  };
}

function idList(content: unknown, key: 'productIds' | 'serviceIds' | 'projectIds' | 'albumIds') {
  if (!content || typeof content !== 'object') return [];
  const value = (content as Record<string, unknown>)[key];
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === 'string').slice(0, 100);
}

function productIdsOf(content: unknown) {
  return idList(content, 'productIds');
}

function contentLimit(content: unknown, fallback: number) {
  const limit = content && typeof content === 'object' ? Number((content as { limit?: unknown }).limit) : NaN;
  if (!Number.isInteger(limit) || limit < 1) return fallback;
  return Math.min(100, limit);
}

function sectionLimit(content: unknown) {
  const ids = productIdsOf(content);
  if (ids.length) return ids.length;
  return contentLimit(content, 10);
}

function priceOf(row: { showPrice: boolean; price: { toString(): string } | null; currency: string }): Price {
  if (!row.showPrice || row.price == null) return null;
  return { amount: row.price.toString(), currency: row.currency.trim() };
}

function altFor(translations: { locale: string; alt: string }[], locale: string) {
  return translations.find((item) => item.locale === locale)?.alt ?? translations[0]?.alt ?? '';
}

function primaryImage(media: MediaLink[] | undefined, locale: Locale) {
  const ready = (media ?? []).filter((item) => item.media.status === 'READY');
  const chosen = ready.find((item) => item.isPrimary) ?? ready[0];
  if (!chosen) return null;
  return {
    url: `/media/${chosen.media.storageKey}/w960.webp`,
    alt: altFor(chosen.media.translations, locale),
  };
}

function albumThumbs(media: MediaLink[] | undefined, locale: Locale) {
  return gallery(media, locale).map((image) => ({
    url: image.thumbUrl,
    fullUrl: image.url,
    alt: image.alt,
  }));
}

function gallery(media: MediaLink[] | undefined, locale: Locale) {
  return (media ?? [])
    .filter((item) => item.media.status === 'READY')
    .map((item) => ({
      url: `/media/${item.media.storageKey}/w1600.webp`,
      thumbUrl: `/media/${item.media.storageKey}/w480.webp`,
      alt: altFor(item.media.translations, locale),
    }));
}
