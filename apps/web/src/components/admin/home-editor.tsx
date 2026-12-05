'use client';

import { useEffect, useState } from 'react';
import { Briefcase, ChevronDown, ChevronUp, ExternalLink, FolderKanban, Home, ImagePlus, Images, LayoutGrid, Package, PanelTop, Plus, Trash2 } from 'lucide-react';
import { categoryArt } from '@/components/public/category-art';
import { toast } from '@/components/admin/toast';
import { staffFetch } from '@/lib/staff-api';

type Locale = 'ar' | 'en';
type Kind = 'hero' | 'featured' | 'services' | 'projects' | 'gallery' | 'copy';
type SlideFields = { title: string; subtitle: string; ctaLabel: string; ctaHref: string; imageUrl: string; logoUrl: string; imageAlt: string; logoAlt: string; mediaId: string };
type TileFields = { title: string; imageUrl: string; href: string };
type BrandFields = { name: string; imageUrl: string };
type ShopCategory = { id: string; parentId: string | null; sortOrder: number; slug: string; ar: string; en: string };
type PickItem = { id: string; name: string; image: string; featured?: boolean };
type IdKey = 'serviceIds' | 'projectIds' | 'albumIds';
type LocaleFields = { title: string; body: string; cta: string; limit: string; productIds: string[]; serviceIds: string[]; projectIds: string[]; albumIds: string[]; slides: SlideFields[]; brands: BrandFields[]; tiles: TileFields[] };
type HomeDraft = Record<Locale, LocaleFields>;
type HomeRow = {
  id: string;
  revision: number;
  type?: string;
  enabled?: boolean;
  sortOrder?: number;
  translations?: { locale: Locale; status?: string; content?: unknown }[];
};
const META: Record<string, { ar: string; en: string; hintAr: string; hintEn: string; kind: Kind; href?: string; icon: typeof Home }> = {
  hero: { ar: 'الواجهة', en: 'Hero', hintAr: 'أضف أو احذف الشرائح، وعدّل عنوان كل شريحة ووصفها وزرها.', hintEn: 'Add or remove slides, and edit each slide title, text, and button.', kind: 'hero', icon: PanelTop },
  featured_products: { ar: 'المنتجات المميزة', en: 'Featured products', hintAr: 'سمّ القسم، ثم اختر المنتجات بالترتيب. من غير اختيار تظهر المنتجات المحددة للصفحة الرئيسية.', hintEn: 'Name the section, then choose products in order. With no selection, products marked for the homepage show.', kind: 'featured', icon: Package },
  services: { ar: 'الخدمات', en: 'Services', hintAr: 'عنوان القسم والزر، واختيار الخدمات التي تظهر بالترتيب.', hintEn: 'The section heading and button, and the services shown, in order.', kind: 'services', href: 'services', icon: Briefcase },
  projects: { ar: 'المشروعات', en: 'Projects', hintAr: 'عنوان القسم والزر، واختيار المشروعات التي تظهر بالترتيب.', hintEn: 'The section heading and button, and the projects shown, in order.', kind: 'projects', href: 'projects', icon: FolderKanban },
  gallery: { ar: 'معرض الصور', en: 'Gallery', hintAr: 'عنوان القسم والزر، واختيار الألبومات التي تظهر بالترتيب.', hintEn: 'The section heading and button, and the albums shown, in order.', kind: 'gallery', href: 'albums', icon: Images },
};

const KEYS = ['eyebrow', 'title', 'body', 'primaryCtaLabel', 'primaryCtaHref', 'secondaryCtaLabel', 'secondaryCtaHref', 'mediaId', 'brands', 'brandLogos', 'tiles', 'slides', 'limit', 'productIds', 'serviceIds', 'projectIds', 'albumIds'] as const;

function rawOf(row: HomeRow, code: Locale): Record<string, unknown> {
  const content = row.translations?.find((item) => item.locale === code)?.content;
  return content && typeof content === 'object' ? { ...(content as Record<string, unknown>) } : {};
}

function clean(raw: Record<string, unknown>, fallbackTitle: string) {
  const next: Record<string, unknown> = {};
  for (const key of KEYS) {
    const value = raw[key];
    if (value === undefined || value === null || value === '') continue;
    next[key] = value;
  }
  if (raw.mediaId === null) next.mediaId = null;
  if (typeof next.title !== 'string' || !String(next.title).trim()) next.title = fallbackTitle;
  return next;
}

function readList<T>(value: unknown, map: (item: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => (item && typeof item === 'object' ? [map(item as Record<string, unknown>)] : []));
}

function idsOf(value: unknown) {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
}

function uuids(ids: string[]) {
  return ids.filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)).slice(0, 100);
}

function pickState(catalog: PickItem[], ids: string[], limit: number, query: string, featuredOnly: boolean) {
  const chosen = ids.map((id) => catalog.find((entry) => entry.id === id) ?? { id, name: id, image: '' });
  const visible = ids.length ? chosen : (featuredOnly ? catalog.filter((item) => item.featured) : catalog).slice(0, limit);
  const needle = query.trim().toLowerCase();
  const matches = catalog.filter((item) => !ids.includes(item.id) && item.name.toLowerCase().includes(needle));
  return { chosen, visible, matches };
}

function readDraft(row: HomeRow): HomeDraft {
  const ctaHref = row.type === 'services' ? '/services' : row.type === 'projects' ? '/projects' : row.type === 'gallery' ? '/gallery' : '';
  const read = (code: Locale): LocaleFields => {
    const raw = rawOf(row, code);
    return {
      title: String(raw.title ?? ''),
      body: String(raw.body ?? ''),
      cta: ctaHref ? (raw.primaryCtaHref === ctaHref ? String(raw.primaryCtaLabel ?? '') : '') : String(raw.primaryCtaLabel ?? ''),
      limit: String(raw.limit ?? (ctaHref ? 6 : 10)),
      productIds: idsOf(raw.productIds),
      serviceIds: idsOf(raw.serviceIds),
      projectIds: idsOf(raw.projectIds),
      albumIds: idsOf(raw.albumIds),
      slides: readList(raw.slides, (slide) => ({
        title: String(slide.title ?? ''),
        subtitle: String(slide.subtitle ?? ''),
        ctaLabel: String(slide.ctaLabel ?? ''),
        ctaHref: String(slide.ctaHref ?? ''),
        imageUrl: String(slide.imageUrl ?? ''),
        logoUrl: String(slide.logoUrl ?? ''),
        imageAlt: String(slide.imageAlt ?? ''),
        logoAlt: String(slide.logoAlt ?? ''),
        mediaId: String(slide.mediaId ?? ''),
      })),
      brands: readBrands(raw),
      tiles: readList(raw.tiles, (tile) => ({
        title: String(tile.title ?? ''),
        imageUrl: String(tile.imageUrl ?? ''),
        href: String(tile.href ?? ''),
      })),
    };
  };
  return alignHome({ ar: read('ar'), en: read('en') });
}

function readBrands(raw: Record<string, unknown>): BrandFields[] {
  const logos = readList(raw.brandLogos, (brand) => ({
    name: String(brand.name ?? '').trim(),
    imageUrl: String(brand.imageUrl ?? '').trim(),
  })).filter((brand) => brand.name || brand.imageUrl);
  if (logos.length) return logos;
  return Array.isArray(raw.brands)
    ? raw.brands.flatMap((name) => (typeof name === 'string' && name.trim() ? [{ name: name.trim(), imageUrl: '' }] : []))
    : [];
}

function brandScore(list: BrandFields[]) {
  return list.reduce((sum, item) => sum + (item.imageUrl ? 2 : 0) + (item.name ? 1 : 0), 0);
}

function alignHome(draft: HomeDraft): HomeDraft {
  const brands = brandScore(draft.en.brands) > brandScore(draft.ar.brands) ? draft.en.brands : draft.ar.brands;
  const count = Math.max(draft.ar.tiles.length, draft.en.tiles.length);
  const tilesFor = (code: Locale) => Array.from({ length: count }, (_, index) => {
    const own = draft[code].tiles[index];
    const other = draft[code === 'ar' ? 'en' : 'ar'].tiles[index];
    return {
      title: own?.title ?? '',
      imageUrl: own?.imageUrl || other?.imageUrl || '',
      href: own?.href || other?.href || '/products',
    };
  });
  return {
    ar: { ...draft.ar, brands: brands.map((brand) => ({ ...brand })), tiles: tilesFor('ar') },
    en: { ...draft.en, brands: brands.map((brand) => ({ ...brand })), tiles: tilesFor('en') },
  };
}

function isInternalPath(value: string) {
  const href = value.trim();
  return Boolean(href) && href.startsWith('/') && !href.startsWith('//') && !href.includes('://') && !href.includes('\\') && href.length <= 300;
}

function moveList<T>(list: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = list.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item as T);
  return copy;
}

function optional(target: Record<string, unknown>, key: string, value: string) {
  const text = value.trim();
  if (text) target[key] = text;
  else delete target[key];
}

function blankSlide(): SlideFields {
  return { title: '', subtitle: '', ctaLabel: '', ctaHref: '', imageUrl: '', logoUrl: '', imageAlt: '', logoAlt: '', mediaId: '' };
}

function applySlides(edits: SlideFields[], invalidLink: string, missingTitle: string) {
  if (edits.length > 8) throw new Error(missingTitle);
  return edits.map((edit) => {
    const title = edit.title.trim();
    if (!title) throw new Error(missingTitle);
    const slide: Record<string, unknown> = { title };
    optional(slide, 'subtitle', edit.subtitle);
    optional(slide, 'ctaLabel', edit.ctaLabel);
    optional(slide, 'imageUrl', edit.imageUrl);
    optional(slide, 'logoUrl', edit.logoUrl);
    optional(slide, 'imageAlt', edit.imageAlt);
    optional(slide, 'logoAlt', edit.logoAlt);
    optional(slide, 'mediaId', edit.mediaId);
    const href = edit.ctaHref.trim();
    if (href) {
      if (!href.startsWith('/') || href.startsWith('//') || href.includes('://')) throw new Error(invalidLink);
      slide.ctaHref = href;
    }
    return slide;
  });
}

function applyBrands(edits: BrandFields[], ar: boolean) {
  if (edits.length > 24) throw new Error(ar ? 'الحد ٢٤ شعار.' : '24 logos maximum.');
  return edits.map((edit, index) => {
    const name = edit.name.trim();
    const n = index + 1;
    if (!name) throw new Error(ar ? `اكتب اسم الشعار ${n}.` : `Logo ${n} needs a name.`);
    if (name.length > 40) throw new Error(ar ? `اسم الشعار ${n} أطول من ٤٠ حرفًا.` : `Logo ${n} name is longer than 40 characters.`);
    const imageUrl = edit.imageUrl.trim();
    if (!isInternalPath(imageUrl)) throw new Error(ar ? `ارفع صورة الشعار ${n}.` : `Upload an image for logo ${n}.`);
    return { name, imageUrl };
  });
}

function hrefSlug(href: string) {
  return new URLSearchParams(href.split('?')[1] ?? '').get('category') ?? '';
}

function imageForCategory(category: ShopCategory, categories: ShopCategory[], tiles: TileFields[]) {
  const previous = tiles.find((tile) => hrefSlug(tile.href) === category.slug && isInternalPath(tile.imageUrl));
  if (previous?.imageUrl) return previous.imageUrl;
  let current: ShopCategory | undefined = category;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const art = categoryArt(`/products?category=${current.slug}`);
    if (art && isInternalPath(art)) return art;
    current = categories.find((item) => item.id === current?.parentId);
  }
  return '/media/photo-cat-switches/w480.webp';
}

function selectedCategoryIds(tiles: TileFields[], categories: ShopCategory[]) {
  const ids: string[] = [];
  for (const tile of tiles) {
    const category = categories.find((item) => item.slug === hrefSlug(tile.href));
    if (category && !ids.includes(category.id)) ids.push(category.id);
  }
  return ids.slice(0, 12);
}

function applyHomeTiles(edits: TileFields[], other: TileFields[], ar: boolean) {
  if (edits.length > 12) throw new Error(ar ? 'الحد ١٢ قسم.' : '12 sections maximum.');
  return edits.map((edit, index) => {
    const title = edit.title.trim() || other[index]?.title.trim() || '';
    const n = index + 1;
    if (!title) throw new Error(ar ? `اكتب عنوان القسم ${n}.` : `Section ${n} needs a title.`);
    if (title.length > 200) throw new Error(ar ? `عنوان القسم ${n} طويل.` : `Section ${n} title is too long.`);
    const href = edit.href.trim() || other[index]?.href.trim() || '';
    if (!isInternalPath(href)) throw new Error(ar ? `رابط القسم ${n} يجب أن يبدأ بـ /` : `Section ${n} link must start with /`);
    const imageUrl = edit.imageUrl.trim() || other[index]?.imageUrl.trim() || '';
    if (!isInternalPath(imageUrl)) throw new Error(ar ? `ارفع صورة القسم ${n}.` : `Upload an image for section ${n}.`);
    return { title, href, imageUrl };
  });
}

export function HomeDesk({ locale }: { locale: Locale }) {
  const [rows, setRows] = useState<HomeRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, HomeDraft>>({});
  const [activeId, setActiveId] = useState('');
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [brandPanel, setBrandPanel] = useState(false);
  const [shopCategories, setShopCategories] = useState<ShopCategory[]>([]);
  const [categoriesReady, setCategoriesReady] = useState(false);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<{ id: string; name: string; image: string }[]>([]);
  const [serviceCatalog, setServiceCatalog] = useState<PickItem[]>([]);
  const [projectCatalog, setProjectCatalog] = useState<PickItem[]>([]);
  const [albumCatalog, setAlbumCatalog] = useState<PickItem[]>([]);
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [sectionName, setSectionName] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const ar = locale === 'ar';

  useEffect(() => {
    let active = true;
    staffFetch<HomeRow[]>('/admin/home')
      .then((items) => {
        if (!active) return;
        const next = Object.fromEntries(items.map((row) => [row.id, readDraft(row)]));
        setRows(items);
        setDrafts(next);
        setSaved(Object.fromEntries(Object.entries(next).map(([id, value]) => [id, JSON.stringify(value)])));
        setActiveId((current) => current || items[0]?.id || '');
      })
      .catch((error: unknown) => {
        if (!active) return;
        toast(error instanceof Error ? error.message : 'Error', 'err');
      })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    staffFetch<{ items: { id: string; archivedAt?: string | null; featured?: boolean; translations?: { locale: string; name?: string }[]; media?: { isPrimary?: boolean; media?: { storageKey?: string; status?: string } }[] }[] }>('/admin/products?page=1&pageSize=100')
      .then(async (payload) => {
        if (!active) return;
        const items = payload.items.flatMap((item) => {
          if (item.archivedAt) return [];
          const translation = item.translations?.find((entry) => entry.locale === locale) ?? item.translations?.[0];
          const media = item.media?.find((entry) => entry.isPrimary)?.media ?? item.media?.[0]?.media;
          const image = media?.storageKey && media.status !== 'FAILED' ? `/media/${media.storageKey}/w480.webp` : '';
          return [{ id: item.id, name: translation?.name?.trim() || item.id, image, featured: Boolean(item.featured) }];
        });
        if (items.length) {
          setCatalog(items);
          return;
        }
        const response = await fetch(`/api/v1/public/products?locale=${locale}&pageSize=100`);
        const publicItems = response.ok ? await response.json() as { items?: { id: string; name: string; image?: { url: string } | null }[] } : null;
        if (!active) return;
        setCatalog((publicItems?.items ?? []).map((item) => ({ id: item.id, name: item.name, image: item.image?.url ?? '' })));
      })
      .catch(() => { if (active) setCatalog([]); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    let active = true;
    staffFetch<{ items: { id: string; archivedAt?: string | null; featured?: boolean; translations?: { locale: string; name?: string }[]; media?: { isPrimary?: boolean; media?: { storageKey?: string; status?: string } }[] }[] }>('/admin/services?page=1&pageSize=100')
      .then(async (payload) => {
        if (!active) return;
        const items = payload.items.flatMap((item) => {
          if (item.archivedAt) return [];
          const translation = item.translations?.find((entry) => entry.locale === locale) ?? item.translations?.[0];
          const media = item.media?.find((entry) => entry.isPrimary)?.media ?? item.media?.[0]?.media;
          const image = media?.storageKey && media.status !== 'FAILED' ? `/media/${media.storageKey}/w480.webp` : '';
          return [{ id: item.id, name: translation?.name?.trim() || item.id, image, featured: Boolean(item.featured) }];
        });
        if (items.length) {
          setServiceCatalog(items);
          return;
        }
        const response = await fetch(`/api/v1/public/services?locale=${locale}&pageSize=100`);
        const publicItems = response.ok ? await response.json() as { items?: { id: string; name: string; image?: { url: string } | null }[] } : null;
        if (!active) return;
        setServiceCatalog((publicItems?.items ?? []).map((item) => ({ id: item.id, name: item.name, image: item.image?.url ?? '', featured: true })));
      })
      .catch(() => { if (active) setServiceCatalog([]); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    let active = true;
    staffFetch<{ items: { id: string; archivedAt?: string | null; kind?: string; translations?: { locale: string; title?: string }[]; media?: { isPrimary?: boolean; media?: { storageKey?: string; status?: string } }[] }[] }>('/admin/projects?page=1&pageSize=100')
      .then(async (payload) => {
        if (!active) return;
        const items = payload.items.flatMap((item) => {
          if (item.archivedAt || item.kind === 'PREVIOUS_WORK') return [];
          const translation = item.translations?.find((entry) => entry.locale === locale) ?? item.translations?.[0];
          const media = item.media?.find((entry) => entry.isPrimary)?.media ?? item.media?.[0]?.media;
          const image = media?.storageKey && media.status !== 'FAILED' ? `/media/${media.storageKey}/w480.webp` : '';
          return [{ id: item.id, name: translation?.title?.trim() || item.id, image }];
        });
        if (items.length) {
          setProjectCatalog(items);
          return;
        }
        const response = await fetch(`/api/v1/public/projects?locale=${locale}&pageSize=100`);
        const publicItems = response.ok ? await response.json() as { items?: { id: string; title: string; image?: { url: string } | null }[] } : null;
        if (!active) return;
        setProjectCatalog((publicItems?.items ?? []).map((item) => ({ id: item.id, name: item.title, image: item.image?.url ?? '' })));
      })
      .catch(() => { if (active) setProjectCatalog([]); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    let active = true;
    staffFetch<{ items: { id: string; archivedAt?: string | null; translations?: { locale: string; title?: string }[]; media?: { media?: { storageKey?: string; status?: string } }[] }[] }>('/admin/albums?page=1&pageSize=100')
      .then(async (payload) => {
        if (!active) return;
        const items = payload.items.flatMap((item) => {
          if (item.archivedAt) return [];
          const translation = item.translations?.find((entry) => entry.locale === locale) ?? item.translations?.[0];
          const media = item.media?.[0]?.media;
          const image = media?.storageKey && media.status !== 'FAILED' ? `/media/${media.storageKey}/w480.webp` : '';
          return [{ id: item.id, name: translation?.title?.trim() || item.id, image }];
        });
        if (items.length) {
          setAlbumCatalog(items);
          return;
        }
        const response = await fetch(`/api/v1/public/albums?locale=${locale}&pageSize=100`);
        const publicItems = response.ok ? await response.json() as { items?: { id: string; title: string; coverUrl?: string | null }[] } : null;
        if (!active) return;
        setAlbumCatalog((publicItems?.items ?? []).map((item) => ({ id: item.id, name: item.title, image: item.coverUrl ?? '' })));
      })
      .catch(() => { if (active) setAlbumCatalog([]); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    let active = true;
    staffFetch<{ items: { id: string; parentId?: string | null; sortOrder?: number; archivedAt?: string | null; translations?: { locale: string; slug?: string; publishedSlug?: string; name?: string; publishedName?: string; status?: string }[] }[]; total?: number }>('/admin/categories?page=1&pageSize=100')
      .then(async (payload) => {
        if (!active) return;
        const pageSize = 100;
        const items = [...payload.items];
        const pages = Math.ceil((payload.total || items.length) / pageSize);
        for (let page = 2; page <= pages; page += 1) {
          const next = await staffFetch<{ items: typeof payload.items }>(`/admin/categories?page=${page}&pageSize=${pageSize}`);
          items.push(...next.items);
        }
        if (!active) return;
        const categories = items.flatMap((item) => {
          if (item.archivedAt) return [];
          const arName = item.translations?.find((entry) => entry.locale === 'ar');
          const enName = item.translations?.find((entry) => entry.locale === 'en');
          const liveSlug = (entry?: { status?: string; slug?: string; publishedSlug?: string }) => (
            entry?.status === 'PUBLISHED' ? (entry.publishedSlug || entry.slug || '') : ''
          );
          const liveName = (entry?: { status?: string; name?: string; publishedName?: string }) => (
            entry?.status === 'PUBLISHED' ? (entry.publishedName || entry.name || '') : (entry?.name || '')
          );
          const slug = liveSlug(arName) || liveSlug(enName);
          if (!slug) return [];
          return [{
            id: item.id,
            parentId: item.parentId ?? null,
            sortOrder: item.sortOrder ?? 0,
            slug,
            ar: liveName(arName).trim() || liveName(enName).trim() || slug,
            en: liveName(enName).trim() || liveName(arName).trim() || slug,
          }];
        });
        categories.sort((a, b) => a.sortOrder - b.sortOrder || a.ar.localeCompare(b.ar, 'ar'));
        setShopCategories(categories);
      })
      .catch(() => { if (active) setShopCategories([]); })
      .finally(() => { if (active) setCategoriesReady(true); });
    return () => { active = false; };
  }, []);

  const sections = rows.filter((item) => item.type !== 'about_preview' && item.type !== 'contact_cta');
  const productRows = sections.filter((item) => item.type === 'featured_products');
  const primaryProduct = productRows[0];
  const row = sections.find((item) => item.id === activeId) ?? sections[0];
  const viewingProducts = row?.type === 'featured_products';
  const viewingServices = row?.type === 'services';
  const viewingProjects = row?.type === 'projects';
  const viewingGallery = row?.type === 'gallery';
  const meta = META[row?.type ?? ''] ?? { ar: row?.type ?? '', en: row?.type ?? '', hintAr: '', hintEn: '', kind: 'copy' as const, icon: Home };
  const draft = row ? drafts[row.id] : undefined;
  const dirty = Boolean(row && draft && JSON.stringify(draft) !== saved[row.id]);
  const fields = draft?.[editLocale];
  const Icon = meta.icon;
  const serviceIds = fields?.serviceIds ?? [];
  const projectIds = fields?.projectIds ?? [];
  const albumIds = fields?.albumIds ?? [];
  const pickLimit = Math.min(100, Math.max(1, Number(fields?.limit) || 6));
  const pickQuery = row ? (queries[row.id] ?? '') : '';
  const servicePick = pickState(serviceCatalog, serviceIds, pickLimit, pickQuery, true);
  const projectPick = pickState(projectCatalog, projectIds, pickLimit, pickQuery, false);
  const albumPick = pickState(albumCatalog, albumIds, pickLimit, pickQuery, false);

  function patch(code: Locale, next: Partial<LocaleFields>) {
    if (!row) return;
    setDrafts((current) => {
      const section = current[row.id];
      if (!section) return current;
      return { ...current, [row.id]: { ...section, [code]: { ...section[code], ...next } } };
    });
  }

  function setSharedIds(key: IdKey, ids: string[]) {
    if (!row) return;
    setDrafts((current) => {
      const section = current[row.id];
      if (!section) return current;
      return {
        ...current,
        [row.id]: {
          ar: { ...section.ar, [key]: ids },
          en: { ...section.en, [key]: ids },
        },
      };
    });
  }

  function setSharedLimit(value: string) {
    if (!row) return;
    setDrafts((current) => {
      const section = current[row.id];
      if (!section) return current;
      return { ...current, [row.id]: { ...section, ar: { ...section.ar, limit: value }, en: { ...section.en, limit: value } } };
    });
  }

  function setProductIds(sectionId: string, ids: string[]) {
    setDrafts((current) => {
      const section = current[sectionId];
      if (!section) return current;
      return {
        ...current,
        [sectionId]: {
          ar: { ...section.ar, productIds: ids },
          en: { ...section.en, productIds: ids },
        },
      };
    });
  }

  function patchTitle(sectionId: string, title: string) {
    setDrafts((current) => {
      const section = current[sectionId];
      if (!section) return current;
      return { ...current, [sectionId]: { ...section, [editLocale]: { ...section[editLocale], title } } };
    });
  }

  function applyRows(items: HomeRow[], selectId?: string) {
    const next = Object.fromEntries(items.map((item) => [item.id, readDraft(item)]));
    setRows(items);
    setDrafts(next);
    setSaved(Object.fromEntries(Object.entries(next).map(([id, value]) => [id, JSON.stringify(value)])));
    if (selectId) setActiveId(selectId);
  }

  async function addProductSection() {
    const title = sectionName.trim();
    if (!title) return;
    setPending(true);
    try {
      const sortOrder = rows.reduce((max, item) => Math.max(max, item.sortOrder ?? 0), 0) + 1;
      const content = { title, limit: 10, productIds: [] as string[] };
      let created = await staffFetch<HomeRow>('/admin/home', {
        method: 'POST',
        body: JSON.stringify({
          type: 'featured_products',
          sortOrder,
          enabled: true,
          translations: [
            { locale: 'ar', content },
            { locale: 'en', content },
          ],
        }),
      });
      for (const code of ['ar', 'en'] as const) {
        created = await staffFetch<HomeRow>(`/admin/home/${created.id}/publish`, {
          method: 'POST',
          body: JSON.stringify({ locale: code, revision: created.revision }),
        });
      }
      const ordered = [...rows].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const anchor = [...ordered].reverse().find((item) => item.type === 'featured_products');
      const ids = ordered.map((item) => item.id);
      ids.splice(anchor ? ids.indexOf(anchor.id) + 1 : ids.length, 0, created.id);
      await staffFetch('/admin/home/reorder', { method: 'POST', body: JSON.stringify({ ids }) });
      const items = await staffFetch<HomeRow[]>('/admin/home');
      applyRows(items, items.find((item) => item.type === 'featured_products')?.id);
      setSectionName('');
      setAddingSection(false);
      toast(ar ? 'تم إضافة القسم.' : 'Section added.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setPending(false);
    }
  }

  async function removeSection(target: HomeRow = row!) {
    if (!target || target.type !== 'featured_products') return;
    setPending(true);
    try {
      await staffFetch(`/admin/home/${target.id}`, { method: 'DELETE' });
      const items = await staffFetch<HomeRow[]>('/admin/home');
      applyRows(items, items.find((item) => item.type === 'featured_products')?.id ?? items.find((item) => item.type !== 'about_preview' && item.type !== 'contact_cta')?.id);
      toast(ar ? 'تم حذف القسم.' : 'Section removed.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setPending(false);
    }
  }

  function patchSlide(index: number, next: Partial<SlideFields>) {
    if (!fields) return;
    const slides = fields.slides.map((slide, item) => (item === index ? { ...slide, ...next } : slide));
    patch(editLocale, { slides });
  }

  function changeSlides(map: (slides: SlideFields[]) => SlideFields[]) {
    if (!row) return;
    setDrafts((current) => {
      const section = current[row.id];
      if (!section) return current;
      return {
        ...current,
        [row.id]: {
          ar: { ...section.ar, slides: map(section.ar.slides) },
          en: { ...section.en, slides: map(section.en.slides) },
        },
      };
    });
  }

  function addSlide() {
    changeSlides((slides) => (slides.length >= 8 ? slides : [...slides, blankSlide()]));
  }

  function removeSlide(index: number) {
    changeSlides((slides) => slides.filter((_, item) => item !== index));
    toast(ar ? 'تم حذف الشريحة. احفظ عشان تنشر التغيير.' : 'Slide removed. Save to publish the change.');
  }

  async function uploadFile(key: string, file: File) {
    const body = new FormData();
    body.set('file', file);
    setUploading(key);
    try {
      const asset = await staffFetch<{ id: string; url: string }>('/admin/media/upload', { method: 'POST', body });
      toast(ar ? 'تم رفع الصورة. احفظ عشان تنشرها.' : 'Image uploaded. Save to publish it.');
      return asset;
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
      return null;
    } finally {
      setUploading(null);
    }
  }

  async function uploadSlide(index: number, file: File) {
    const asset = await uploadFile(`slide:${index}`, file);
    if (!asset) return;
    changeSlides((slides) => slides.map((slide, item) => (item === index ? { ...slide, imageUrl: asset.url, mediaId: asset.id } : slide)));
  }

  function changeLocales(map: (code: Locale, fields: LocaleFields) => LocaleFields) {
    if (!row) return;
    const id = row.id;
    setDrafts((current) => {
      const section = current[id];
      if (!section) return current;
      return { ...current, [id]: { ar: map('ar', section.ar), en: map('en', section.en) } };
    });
  }

  function updateBrands(map: (brands: BrandFields[]) => BrandFields[]) {
    changeLocales((_code, item) => ({ ...item, brands: map(item.brands) }));
  }

  function addBrand() {
    updateBrands((brands) => (brands.length >= 24 ? brands : [...brands, { name: '', imageUrl: '' }]));
  }

  function removeBrand(index: number) {
    updateBrands((brands) => brands.filter((_, item) => item !== index));
    toast(ar ? 'تم حذف الشعار. احفظ عشان تنشر التغيير.' : 'Logo removed. Save to publish the change.');
  }

  async function uploadBrand(index: number, file: File) {
    const asset = await uploadFile(`brand:${index}`, file);
    if (asset) updateBrands((brands) => brands.map((brand, item) => (item === index ? { ...brand, imageUrl: asset.url } : brand)));
  }

  function setCategoryIds(ids: string[]) {
    if (!shopCategories.length) return;
    const next = [...new Set(ids)].slice(0, 12);
    changeLocales((code, item) => ({
      ...item,
      tiles: next.flatMap((id) => {
        const category = shopCategories.find((entry) => entry.id === id);
        if (!category) return [];
        const title = category[code].trim() || category.ar.trim() || category.en.trim();
        if (!title) return [];
        return [{
          title,
          href: `/products?category=${category.slug}`,
          imageUrl: imageForCategory(category, shopCategories, item.tiles),
        }];
      }),
    }));
  }

  async function toggle(target: HomeRow = row!) {
    if (!target) return;
    try {
      const translations = (['ar', 'en'] as const).map((code) => ({
        locale: code,
        content: clean(rawOf(target, code), code === 'ar' ? 'الصقر' : 'ALSAKR'),
      }));
      const saved = await staffFetch<HomeRow>(`/admin/home/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ type: target.type, sortOrder: target.sortOrder ?? 0, enabled: target.enabled === false, revision: target.revision, translations }),
      });
      setRows((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      toast(saved.enabled === false ? (ar ? 'تم إخفاء القسم من الصفحة.' : 'Section hidden.') : (ar ? 'القسم ظاهر في الصفحة.' : 'Section is visible.'));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    }
  }

  async function persist(target: HomeRow) {
    const currentDraft = drafts[target.id];
    if (!currentDraft) return target;
    const kind = META[target.type ?? '']?.kind ?? 'copy';
    const chosen = uuids(currentDraft.ar.productIds);
    const chosenServices = uuids(currentDraft.ar.serviceIds);
    const chosenProjects = uuids(currentDraft.ar.projectIds);
    const chosenAlbums = uuids(currentDraft.ar.albumIds);
    const limit = chosen.length || Math.min(100, Math.max(1, Number(currentDraft.ar.limit) || 10));
    const translations = (['ar', 'en'] as const).map((code) => {
      const item = currentDraft[code];
      const slideTitle = item.slides.find((slide) => slide.title.trim())?.title.trim() ?? '';
      const title = item.title.trim() || (kind === 'hero' ? slideTitle : '');
      if (!title) throw new Error(code === 'ar' ? 'العنوان العربي مطلوب.' : 'The English title is required.');
      const raw = rawOf(target, code);
      raw.title = title;
      if (kind !== 'featured' && kind !== 'hero') {
        const body = item.body.trim();
        if (body) raw.body = body;
        else delete raw.body;
      }
      if (kind === 'featured') {
        raw.limit = limit;
        raw.productIds = chosen;
      }
      const pick = kind === 'services'
        ? { key: 'serviceIds' as const, ids: chosenServices, href: '/services' }
        : kind === 'projects'
          ? { key: 'projectIds' as const, ids: chosenProjects, href: '/projects' }
          : kind === 'gallery'
            ? { key: 'albumIds' as const, ids: chosenAlbums, href: '/gallery' }
            : null;
      if (pick) {
        raw.limit = pick.ids.length || Math.min(100, Math.max(1, Number(currentDraft.ar.limit) || 6));
        raw[pick.key] = pick.ids;
        const label = item.cta.trim();
        if (label) {
          raw.primaryCtaLabel = label;
          raw.primaryCtaHref = pick.href;
        } else {
          delete raw.primaryCtaLabel;
          delete raw.primaryCtaHref;
        }
      }
      if (kind === 'hero') {
        const otherFields = currentDraft[code === 'ar' ? 'en' : 'ar'];
        const slides = item.slides.map((slide, index) => ({
          ...slide,
          title: slide.title.trim() || otherFields.slides[index]?.title.trim() || '',
        }));
        raw.slides = applySlides(
          slides,
          ar ? 'رابط الزر يجب أن يبدأ بـ /' : 'A button link must start with /',
          ar
            ? (code === 'ar' ? 'اكتب عنوان كل شريحة بالعربية.' : 'اكتب عنوان كل شريحة بالإنجليزية.')
            : (code === 'ar' ? 'Every Arabic slide needs a title.' : 'Every English slide needs a title.'),
        );
        const brandSource = brandScore(currentDraft.ar.brands) >= brandScore(currentDraft.en.brands) ? currentDraft.ar.brands : currentDraft.en.brands;
        const brands = applyBrands(brandSource, ar);
        if (brands.length) {
          raw.brandLogos = brands;
          raw.brands = brands.map((brand) => brand.name);
        } else {
          delete raw.brandLogos;
          delete raw.brands;
        }
        const tiles = applyHomeTiles(item.tiles, otherFields.tiles, ar);
        if (tiles.length) raw.tiles = tiles;
        else delete raw.tiles;
      }
      return { locale: code, content: clean(raw, title) };
    });
    let saved = await staffFetch<HomeRow>(`/admin/home/${target.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ type: target.type, sortOrder: target.sortOrder ?? 0, enabled: target.enabled ?? true, revision: target.revision, translations }),
    });
    for (const code of ['ar', 'en'] as const) {
      saved = await staffFetch<HomeRow>(`/admin/home/${saved.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ locale: code, revision: saved.revision }),
      });
    }
    return saved;
  }

  async function save() {
    const targets = viewingProducts
      ? productRows.filter((item) => drafts[item.id] && JSON.stringify(drafts[item.id]) !== saved[item.id])
      : (row && draft ? [row] : []);
    if (!targets.length) return;
    setPending(true);
    try {
      const savedRows: HomeRow[] = [];
      for (const item of targets) savedRows.push(await persist(item));
      setRows((current) => current.map((item) => savedRows.find((next) => next.id === item.id) ?? item));
      setDrafts((current) => {
        const next = { ...current };
        for (const item of savedRows) next[item.id] = readDraft(item);
        return next;
      });
      setSaved((current) => {
        const next = { ...current };
        for (const item of savedRows) next[item.id] = JSON.stringify(readDraft(item));
        return next;
      });
      toast(ar ? 'تم الحفظ والنشر.' : 'Saved and published.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setPending(false);
    }
  }

  if (!loaded) {
    return (
      <div className="home-studio">
        <div className="skeleton-card" style={{ height: '3rem' }} />
        <div className="skeleton-card" style={{ height: '18rem' }} />
      </div>
    );
  }

  return (
    <div className="home-studio">
      <header className="desk-page-head">
        <div className="desk-page-copy">
          <p className="desk-eyebrow">{ar ? 'المحتوى' : 'Content'}</p>
          <h1>{ar ? 'الصفحة الرئيسية' : 'Home page'}</h1>
          <p>{ar ? 'الهيرو، والشعارات والأقسام تحتها، وباقي أقسام أول صفحة.' : 'The hero, the logos and sections under them, and the rest of the first page.'}</p>
        </div>
        <div className="desk-page-actions">
          <div className="home-lang" role="group" aria-label={ar ? 'لغة التحرير' : 'Editing language'}>
            <button type="button" className={editLocale === 'ar' ? 'is-active' : ''} aria-pressed={editLocale === 'ar'} onClick={() => setEditLocale('ar')}>العربية</button>
            <button type="button" className={editLocale === 'en' ? 'is-active' : ''} aria-pressed={editLocale === 'en'} onClick={() => setEditLocale('en')}>English</button>
          </div>
          <a className="text-link" href={`/${editLocale}`}><ExternalLink className="icon" aria-hidden="true" />{ar ? 'فتح الصفحة' : 'Open the page'}</a>
        </div>
      </header>
      <div className="home-tabs" role="tablist" aria-label={ar ? 'أقسام الصفحة' : 'Page sections'}>
        {sections.filter((item) => item.type !== 'featured_products' || item.id === primaryProduct?.id).map((item) => {
          const section = META[item.type ?? ''];
          const TabIcon = section?.icon ?? Home;
          const selected = brandPanel ? false : item.type === 'featured_products' ? viewingProducts : item.id === row?.id;
          return [
            <button key={item.id} className={selected ? 'home-tab is-active' : 'home-tab'} type="button" role="tab" aria-selected={selected} onClick={() => { setBrandPanel(false); setActiveId(item.id); }}>
              <TabIcon className="icon" aria-hidden="true" />
              {item.type === 'featured_products' ? (ar ? 'الأكثر طلبا' : 'Popular products') : (ar ? (section?.ar ?? item.type) : (section?.en ?? item.type))}
            </button>,
            item.type === 'hero' ? (
              <button key="home-brands" className={brandPanel ? 'home-tab is-active' : 'home-tab'} type="button" role="tab" aria-selected={brandPanel} onClick={() => { setActiveId(item.id); setBrandPanel(true); }}>
                <LayoutGrid className="icon" aria-hidden="true" />
                {ar ? 'الشعارات والأقسام' : 'Logos and sections'}
              </button>
            ) : null,
          ];
        })}
      </div>
      {brandPanel && row?.type === 'hero' && fields ? (
        <LogosDesk
          ar={ar}
          locale={locale}
          editLocale={editLocale}
          brands={fields.brands}
          tiles={fields.tiles}
          categories={shopCategories}
          categoriesReady={categoriesReady}
          uploading={uploading}
          dirty={dirty}
          pending={pending}
          onBrandName={(index, name) => updateBrands((brands) => brands.map((brand, item) => (item === index ? { ...brand, name } : brand)))}
          onMoveBrand={(index, direction) => updateBrands((brands) => moveList(brands, index, direction))}
          onAddBrand={addBrand}
          onRemoveBrand={removeBrand}
          onUploadBrand={(index, file) => void uploadBrand(index, file)}
          onCategories={setCategoryIds}
          onSave={() => void save()}
        />
      ) : viewingProducts ? (
        <section className="home-form" role="tabpanel">
          <div className="home-toolbar">
            <div>
              <h2><Package className="icon" aria-hidden="true" />{ar ? 'الأكثر طلبا' : 'Popular products'}</h2>
              <p className="hint">{ar ? 'اختار المنتجات لكل قسم. أي قسم جديد ينزل تحت الأقسام الحالية في نفس التاب.' : 'Choose the products for each section. A new section is added below the current ones in this tab.'}</p>
            </div>
          </div>
          <div className="band-stack">
            {productRows.map((item, index) => {
              const band = drafts[item.id];
              if (!band) return null;
              const ids = band.ar.productIds;
              const limit = Math.min(100, Math.max(1, Number(band.ar.limit) || 10));
              const chosen = ids.map((id) => catalog.find((entry) => entry.id === id) ?? { id, name: id, image: '' });
              const visible = ids.length ? chosen : catalog.filter((product) => product.featured).slice(0, limit);
              const query = queries[item.id] ?? '';
              const matches = catalog.filter((product) => product.name.toLowerCase().includes(query.trim().toLowerCase()));
              return (
                <article key={item.id} className="band-card">
                  <div className="band-head">
                    <span className="band-index">{index + 1}</span>
                    <input value={band[editLocale].title} aria-label={ar ? 'اسم القسم' : 'Section name'} onChange={(event) => patchTitle(item.id, event.target.value)} />
                    <button className="btn btn-outline" type="button" onClick={() => void toggle(item)}>{item.enabled === false ? (ar ? 'إظهار' : 'Show') : (ar ? 'إخفاء' : 'Hide')}</button>
                    {index > 0 ? <button className="icon-btn" type="button" aria-label={ar ? 'حذف القسم' : 'Remove section'} onClick={() => void removeSection(item)}><Trash2 className="icon" aria-hidden="true" /></button> : null}
                  </div>
                  <p className="hint">{ids.length ? (ar ? `${ids.length} منتج مختار` : `${ids.length} selected`) : (ar ? `بتظهر أول ${limit} منتج محدد للصفحة الرئيسية` : `The first ${limit} products marked for the homepage show`)}</p>
                  <h3>{ar ? 'المنتجات في الصفحة' : 'Products on the page'}</h3>
                  <div className="pick-grid">
                    {visible.map((product) => (
                      <div key={product.id} className="pick-card is-on">
                        {product.image ? <img src={product.image} alt="" /> : <span className="pick-empty" />}
                        <span>{product.name}</span>
                        {ids.length ? (
                          <button type="button" aria-label={ar ? 'إزالة' : 'Remove'} onClick={() => setProductIds(item.id, ids.filter((id) => id !== product.id))}>
                            <Trash2 className="icon" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    ))}
                    {visible.length === 0 ? <p className="hint">{ar ? 'لا توجد منتجات مضافة بعد.' : 'No products have been added yet.'}</p> : null}
                  </div>
                  {ids.length === 0 ? (
                    <label className="field">
                      {ar ? 'عدد المنتجات التلقائي' : 'Automatic count'}
                      <input type="number" dir="ltr" inputMode="numeric" min={1} max={100} step={1} value={band.ar.limit} onChange={(event) => {
                        const value = event.target.value;
                        if (value !== '' && !/^\d{1,3}$/.test(value)) return;
                        setDrafts((current) => {
                          const section = current[item.id];
                          if (!section) return current;
                          return { ...current, [item.id]: { ...section, ar: { ...section.ar, limit: value }, en: { ...section.en, limit: value } } };
                        });
                      }} />
                    </label>
                  ) : null}
                  <label className="field">
                    {ar ? 'ابحث وأضف منتج' : 'Search and add a product'}
                    <input value={query} onChange={(event) => setQueries((current) => ({ ...current, [item.id]: event.target.value }))} />
                  </label>
                  <h3>{ar ? 'اختار من المنتجات المضافة' : 'Choose from added products'}</h3>
                  <div className="pick-grid pick-scroll">
                    {matches.filter((product) => !ids.includes(product.id)).map((product) => (
                      <button key={product.id} className="pick-card" type="button" disabled={ids.length >= 100} onClick={() => setProductIds(item.id, [...ids, product.id])}>
                        {product.image ? <img src={product.image} alt="" /> : <span className="pick-empty" />}
                        <span>{product.name}</span>
                        <Plus className="icon" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="home-actions">
            {addingSection ? (
              <>
                <input className="home-section-name" value={sectionName} placeholder={ar ? 'اسم القسم، مثل الأفضل' : 'Section name, such as Best picks'} aria-label={ar ? 'اسم القسم' : 'Section name'} onChange={(event) => setSectionName(event.target.value)} />
                <button className="btn btn-ink" type="button" disabled={pending || !sectionName.trim()} onClick={() => void addProductSection()}>{ar ? 'إضافة تحتها' : 'Add below'}</button>
                <button className="btn btn-outline" type="button" onClick={() => { setAddingSection(false); setSectionName(''); }}>{ar ? 'إلغاء' : 'Cancel'}</button>
              </>
            ) : (
              <button className="btn btn-outline" type="button" onClick={() => setAddingSection(true)}>
                <Plus className="icon" aria-hidden="true" />
                {ar ? 'إضافة قسم منتجات تحتها' : 'Add a product section below'}
              </button>
            )}
          </div>
          {productRows.some((item) => drafts[item.id] && JSON.stringify(drafts[item.id]) !== saved[item.id]) ? (
            <div className="home-save">
              <span>{ar ? 'في تعديلات لم تُنشر' : 'Unpublished changes'}</span>
              <button className="btn btn-ink" type="button" disabled={pending} onClick={() => void save()}>
                {pending ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? 'حفظ ونشر' : 'Save and publish')}
              </button>
            </div>
          ) : null}
        </section>
      ) : viewingServices && row && fields ? (
        <SectionPicker
          ar={ar}
          icon={Briefcase}
          heading={ar ? 'الخدمات' : 'Services'}
          hint={ar ? meta.hintAr : meta.hintEn}
          addHref={`/${locale}/admin/services?new=1`}
          addLabel={ar ? 'إضافة خدمة' : 'Add a service'}
          enabled={row.enabled !== false}
          onToggle={() => void toggle()}
          title={fields.title}
          body={fields.body}
          cta={fields.cta}
          ctaLabel={ar ? 'نص زر كل الخدمات' : 'All-services button'}
          ctaPlaceholder={ar ? 'كل الخدمات' : 'All services'}
          onTitle={(value) => patch(editLocale, { title: value })}
          onBody={(value) => patch(editLocale, { body: value })}
          onCta={(value) => patch(editLocale, { cta: value })}
          ids={serviceIds}
          visible={servicePick.visible}
          matches={servicePick.matches}
          query={pickQuery}
          onQuery={(value) => setQueries((current) => ({ ...current, [row.id]: value }))}
          limit={fields.limit}
          selectedText={ar ? `${serviceIds.length} خدمة مختارة` : `${serviceIds.length} selected`}
          autoText={ar ? `بتظهر أول ${pickLimit} خدمات مميزة` : `The first ${pickLimit} featured services show`}
          onPageLabel={ar ? 'الخدمات في الصفحة' : 'Services on the page'}
          countLabel={ar ? 'عدد الخدمات التلقائي' : 'Automatic count'}
          searchLabel={ar ? 'ابحث وأضف خدمة' : 'Search and add a service'}
          chooseLabel={ar ? 'اختار من الخدمات المضافة' : 'Choose from added services'}
          emptyText={ar ? 'لا توجد خدمات منشورة بعد.' : 'No published services yet.'}
          onLimit={setSharedLimit}
          onRemove={(id) => setSharedIds('serviceIds', serviceIds.filter((item) => item !== id))}
          onAdd={(id) => setSharedIds('serviceIds', [...serviceIds, id])}
          dirty={dirty}
          pending={pending}
          onSave={() => void save()}
        />
      ) : viewingProjects && row && fields ? (
        <SectionPicker
          ar={ar}
          icon={FolderKanban}
          heading={ar ? 'المشروعات' : 'Projects'}
          hint={ar ? meta.hintAr : meta.hintEn}
          addHref={`/${locale}/admin/projects?new=1`}
          addLabel={ar ? 'إضافة مشروع' : 'Add a project'}
          enabled={row.enabled !== false}
          onToggle={() => void toggle()}
          title={fields.title}
          body={fields.body}
          cta={fields.cta}
          ctaLabel={ar ? 'نص زر المشروعات' : 'Projects button'}
          ctaPlaceholder={ar ? 'كل المشروعات' : 'All projects'}
          onTitle={(value) => patch(editLocale, { title: value })}
          onBody={(value) => patch(editLocale, { body: value })}
          onCta={(value) => patch(editLocale, { cta: value })}
          ids={projectIds}
          visible={projectPick.visible}
          matches={projectPick.matches}
          query={pickQuery}
          onQuery={(value) => setQueries((current) => ({ ...current, [row.id]: value }))}
          limit={fields.limit}
          selectedText={ar ? `${projectIds.length} مشروع مختار` : `${projectIds.length} selected`}
          autoText={ar ? `بتظهر أول ${pickLimit} مشروعات` : `The first ${pickLimit} projects show`}
          onPageLabel={ar ? 'المشروعات في الصفحة' : 'Projects on the page'}
          countLabel={ar ? 'عدد المشروعات التلقائي' : 'Automatic count'}
          searchLabel={ar ? 'ابحث وأضف مشروع' : 'Search and add a project'}
          chooseLabel={ar ? 'اختار من المشروعات المضافة' : 'Choose from added projects'}
          emptyText={ar ? 'لا توجد مشروعات منشورة بعد.' : 'No published projects yet.'}
          onLimit={setSharedLimit}
          onRemove={(id) => setSharedIds('projectIds', projectIds.filter((item) => item !== id))}
          onAdd={(id) => setSharedIds('projectIds', [...projectIds, id])}
          dirty={dirty}
          pending={pending}
          onSave={() => void save()}
        />
      ) : viewingGallery && row && fields ? (
        <SectionPicker
          ar={ar}
          icon={Images}
          heading={ar ? 'معرض الصور' : 'Gallery'}
          hint={ar ? meta.hintAr : meta.hintEn}
          addHref={`/${locale}/admin/albums?new=1`}
          addLabel={ar ? 'إضافة ألبوم' : 'Add an album'}
          enabled={row.enabled !== false}
          onToggle={() => void toggle()}
          title={fields.title}
          body={fields.body}
          cta={fields.cta}
          ctaLabel={ar ? 'نص زر كل الألبومات' : 'All-albums button'}
          ctaPlaceholder={ar ? 'كل الألبومات' : 'All albums'}
          onTitle={(value) => patch(editLocale, { title: value })}
          onBody={(value) => patch(editLocale, { body: value })}
          onCta={(value) => patch(editLocale, { cta: value })}
          ids={albumIds}
          visible={albumPick.visible}
          matches={albumPick.matches}
          query={pickQuery}
          onQuery={(value) => setQueries((current) => ({ ...current, [row.id]: value }))}
          limit={fields.limit}
          selectedText={ar ? `${albumIds.length} ألبوم مختار` : `${albumIds.length} selected`}
          autoText={ar ? `بتظهر أول ${pickLimit} ألبومات` : `The first ${pickLimit} albums show`}
          onPageLabel={ar ? 'الألبومات في الصفحة' : 'Albums on the page'}
          countLabel={ar ? 'عدد الألبومات التلقائي' : 'Automatic count'}
          searchLabel={ar ? 'ابحث وأضف ألبوم' : 'Search and add an album'}
          chooseLabel={ar ? 'اختار من الألبومات المضافة' : 'Choose from added albums'}
          emptyText={ar ? 'لا توجد ألبومات منشورة بعد.' : 'No published albums yet.'}
          onLimit={setSharedLimit}
          onRemove={(id) => setSharedIds('albumIds', albumIds.filter((item) => item !== id))}
          onAdd={(id) => setSharedIds('albumIds', [...albumIds, id])}
          dirty={dirty}
          pending={pending}
          onSave={() => void save()}
        />
      ) : row && fields ? (
        <section className="home-form" role="tabpanel">
            <div className="home-toolbar">
              <div>
                <h2><Icon className="icon" aria-hidden="true" />{ar ? meta.ar : meta.en}</h2>
                <p className="hint">{ar ? meta.hintAr : meta.hintEn}</p>
              </div>
              <div className="home-meta">
                <span className={row.enabled === false ? 'pill pill-warn' : 'pill pill-ok'}>{row.enabled === false ? (ar ? 'مخفي' : 'Hidden') : (ar ? 'ظاهر' : 'Visible')}</span>
              </div>
            </div>
            <div className="home-actions">
              <button className="btn btn-outline" type="button" onClick={() => void toggle()}>{row.enabled === false ? (ar ? 'إظهار' : 'Show') : (ar ? 'إخفاء' : 'Hide')}</button>
              {meta.href ? <a className="btn btn-outline" href={`/${locale}/admin/${meta.href}`}>{ar ? 'إدارة العناصر' : 'Manage items'}</a> : null}
            </div>
            {meta.kind !== 'hero' && meta.kind !== 'featured' ? (
              <label className="field">
                {ar ? 'العنوان' : 'Title'}
                <input value={fields.title} onChange={(event) => patch(editLocale, { title: event.target.value })} />
              </label>
            ) : null}
            {meta.kind !== 'featured' && meta.kind !== 'hero' ? (
              <label className="field">
                {ar ? 'النص' : 'Text'}
                <textarea value={fields.body} onChange={(event) => patch(editLocale, { body: event.target.value })} />
              </label>
            ) : null}
            {meta.kind === 'hero' ? (
              <div className="home-slides">
                {fields.slides.map((slide, index) => (
                  <div key={index} className="home-slide">
                    <div className="home-slide-head">
                      <span>{ar ? `الشريحة ${index + 1}` : `Slide ${index + 1}`}</span>
                      <button className="icon-btn" type="button" aria-label={ar ? 'حذف الشريحة' : 'Remove slide'} title={ar ? 'حذف الشريحة' : 'Remove slide'} onClick={() => removeSlide(index)}>
                        <Trash2 className="icon" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="home-slide-grid">
                      <label className="field">{ar ? 'العنوان' : 'Title'}<input value={slide.title} onChange={(event) => patchSlide(index, { title: event.target.value })} /></label>
                      <label className="field">{ar ? 'الوصف' : 'Text'}<input value={slide.subtitle} onChange={(event) => patchSlide(index, { subtitle: event.target.value })} /></label>
                      <label className="field">{ar ? 'نص الزر' : 'Button'}<input value={slide.ctaLabel} onChange={(event) => patchSlide(index, { ctaLabel: event.target.value })} /></label>
                      <label className="field">{ar ? 'الرابط' : 'Link'}<input dir="ltr" value={slide.ctaHref} onChange={(event) => patchSlide(index, { ctaHref: event.target.value })} /></label>
                      <label className={`slide-photo${uploading === `slide:${index}` ? ' is-busy' : ''}`}>
                        {slide.imageUrl ? <img src={slide.imageUrl} alt="" /> : (
                          <span className="slide-photo-empty">
                            <ImagePlus className="icon" aria-hidden="true" />
                            {ar ? 'لا توجد صورة بعد' : 'No image yet'}
                          </span>
                        )}
                        <span className="btn btn-gold">
                          <ImagePlus className="icon" aria-hidden="true" />
                          {uploading === `slide:${index}`
                            ? (ar ? 'جارٍ رفع الصورة' : 'Uploading image')
                            : (slide.imageUrl ? (ar ? 'تغيير صورة الشريحة' : 'Change slide image') : (ar ? 'اختيار صورة الشريحة' : 'Choose slide image'))}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={uploading !== null}
                          aria-label={ar ? 'صورة الشريحة' : 'Slide image'}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void uploadSlide(index, file);
                            event.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
                <button className="btn btn-outline" type="button" disabled={fields.slides.length >= 8} onClick={addSlide}>
                  <Plus className="icon" aria-hidden="true" />
                  {fields.slides.length >= 8 ? (ar ? 'الحد ٨ شرائح' : '8 slides maximum') : (ar ? 'إضافة شريحة' : 'Add slide')}
                </button>
              </div>
            ) : null}
            {dirty ? (
              <div className="home-save">
                <span>{ar ? 'في تعديلات لم تُنشر' : 'Unpublished changes'}</span>
                <button className="btn btn-ink" type="button" disabled={pending} onClick={() => void save()}>
                  {pending ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? 'حفظ ونشر' : 'Save and publish')}
                </button>
              </div>
            ) : null}
        </section>
      ) : <p className="empty-state">{ar ? 'لا توجد أقسام.' : 'No sections.'}</p>}
    </div>
  );
}

function categoryLabel(category: ShopCategory, categories: ShopCategory[], code: Locale) {
  const parent = categories.find((item) => item.id === category.parentId);
  const name = category[code];
  return parent ? `${parent[code]} / ${name}` : name;
}

function LogosDesk({
  ar,
  locale,
  editLocale,
  brands,
  tiles,
  categories,
  categoriesReady,
  uploading,
  dirty,
  pending,
  onBrandName,
  onMoveBrand,
  onAddBrand,
  onRemoveBrand,
  onUploadBrand,
  onCategories,
  onSave,
}: {
  ar: boolean;
  locale: Locale;
  editLocale: Locale;
  brands: BrandFields[];
  tiles: TileFields[];
  categories: ShopCategory[];
  categoriesReady: boolean;
  uploading: string | null;
  dirty: boolean;
  pending: boolean;
  onBrandName: (index: number, name: string) => void;
  onMoveBrand: (index: number, direction: -1 | 1) => void;
  onAddBrand: () => void;
  onRemoveBrand: (index: number) => void;
  onUploadBrand: (index: number, file: File) => void;
  onCategories: (ids: string[]) => void;
  onSave: () => void;
}) {
  const [query, setQuery] = useState('');
  const selectedIds = selectedCategoryIds(tiles, categories);
  const selected = selectedIds.flatMap((id) => {
    const category = categories.find((item) => item.id === id);
    return category ? [category] : [];
  });
  const needle = query.trim().toLowerCase();
  const matches = categories.filter((category) => {
    if (selectedIds.includes(category.id)) return false;
    if (!needle) return true;
    const label = categoryLabel(category, categories, editLocale).toLowerCase();
    return label.includes(needle) || category.slug.toLowerCase().includes(needle);
  });
  return (
    <section className="home-form" role="tabpanel">
      <div className="home-toolbar">
        <div>
          <h2><LayoutGrid className="icon" aria-hidden="true" />{ar ? 'الشعارات والأقسام' : 'Logos and sections'}</h2>
          <p className="hint">{ar ? 'شريط الشعارات، وتحته تصنيفات تختارها من التصنيفات الموجودة. الاسم والرابط بيتاخدوا من التصنيف.' : 'The logo strip, then categories you pick from the ones that already exist. The name and link come from the category.'}</p>
        </div>
      </div>

      <div className="home-block">
        <div className="home-block-head">
          <h3>{ar ? 'الشعارات' : 'Logos'}</h3>
          <p className="hint">{ar ? 'تظهر كشريط متحرك تحت الواجهة. الاسم واحد في العربية والإنجليزية.' : 'They scroll under the hero. The name is the same in Arabic and English.'}</p>
        </div>
        <div className="logo-grid">
          {brands.map((brand, index) => (
            <article key={`brand-${index}`} className="logo-card">
              <div className="logo-card-head">
                <span>{index + 1}</span>
                <span className="logo-card-tools">
                  <button className="icon-btn" type="button" disabled={index === 0} aria-label={ar ? 'تقديم الشعار' : 'Move logo earlier'} onClick={() => onMoveBrand(index, -1)}><ChevronUp className="icon" aria-hidden="true" /></button>
                  <button className="icon-btn" type="button" disabled={index === brands.length - 1} aria-label={ar ? 'تأخير الشعار' : 'Move logo later'} onClick={() => onMoveBrand(index, 1)}><ChevronDown className="icon" aria-hidden="true" /></button>
                  <button className="icon-btn" type="button" aria-label={ar ? 'حذف الشعار' : 'Remove logo'} onClick={() => onRemoveBrand(index)}><Trash2 className="icon" aria-hidden="true" /></button>
                </span>
              </div>
              <label className={`logo-photo${uploading === `brand:${index}` ? ' is-busy' : ''}`}>
                {brand.imageUrl ? <img src={brand.imageUrl} alt="" /> : (
                  <span className="logo-empty"><ImagePlus className="icon" aria-hidden="true" />{ar ? 'ارفع الشعار' : 'Upload logo'}</span>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploading !== null}
                  aria-label={ar ? `صورة الشعار ${index + 1}` : `Logo ${index + 1} image`}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onUploadBrand(index, file);
                    event.target.value = '';
                  }}
                />
              </label>
              <label className="field">
                {ar ? 'اسم الشعار' : 'Logo name'}
                <input maxLength={40} value={brand.name} onChange={(event) => onBrandName(index, event.target.value)} />
              </label>
            </article>
          ))}
        </div>
        {brands.length === 0 ? <p className="hint">{ar ? 'لا توجد شعارات. الشريط يختفي من الصفحة.' : 'No logos. The strip stays off the page.'}</p> : null}
        <button className="btn btn-outline" type="button" disabled={brands.length >= 24} onClick={onAddBrand}>
          <Plus className="icon" aria-hidden="true" />
          {brands.length >= 24 ? (ar ? 'الحد ٢٤ شعار' : '24 logos maximum') : (ar ? 'إضافة شعار' : 'Add logo')}
        </button>
      </div>

      <div className="home-block">
        <div className="home-block-head">
          <h3>{ar ? 'الأقسام تحت الشعارات' : 'Sections under the logos'}</h3>
          <p className="hint">{ar ? 'اختار من التصنيفات المنشورة. الاسم يظهر بلغة التحرير، والرابط يفتح منتجات التصنيف.' : 'Choose from the published categories. The name follows the editing language, and the link opens that category’s products.'}</p>
        </div>
        {!categoriesReady ? <p className="hint">{ar ? 'جارٍ تحميل التصنيفات.' : 'Loading categories.'}</p> : (
          <>
            <div className="logo-grid">
              {selected.map((category, index) => {
                const image = imageForCategory(category, categories, tiles);
                return (
                  <article key={category.id} className="logo-card">
                    <div className="logo-card-head">
                      <span>{index + 1}</span>
                      <span className="logo-card-tools">
                        <button className="icon-btn" type="button" disabled={index === 0} aria-label={ar ? 'تقديم القسم' : 'Move section earlier'} onClick={() => onCategories(moveList(selectedIds, index, -1))}><ChevronUp className="icon" aria-hidden="true" /></button>
                        <button className="icon-btn" type="button" disabled={index === selected.length - 1} aria-label={ar ? 'تأخير القسم' : 'Move section later'} onClick={() => onCategories(moveList(selectedIds, index, 1))}><ChevronDown className="icon" aria-hidden="true" /></button>
                        <button className="icon-btn" type="button" aria-label={ar ? 'إزالة القسم' : 'Remove section'} onClick={() => {
                          onCategories(selectedIds.filter((id) => id !== category.id));
                          toast(ar ? 'تمت إزالة التصنيف. احفظ عشان تنشر التغيير.' : 'Category removed. Save to publish the change.');
                        }}><Trash2 className="icon" aria-hidden="true" /></button>
                      </span>
                    </div>
                    <img className="logo-choice" src={image} alt="" />
                    <strong>{categoryLabel(category, categories, editLocale)}</strong>
                  </article>
                );
              })}
            </div>
            {selected.length === 0 ? <p className="hint">{ar ? 'لا توجد أقسام. الشبكة تختفي من الصفحة بعد الحفظ.' : 'No sections. The grid leaves the page after you save.'}</p> : null}
            <label className="field">
              {ar ? 'ابحث في التصنيفات' : 'Search categories'}
              <input value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <h3>{ar ? 'اختار من التصنيفات' : 'Choose from categories'}</h3>
            <div className="pick-grid pick-scroll">
              {matches.map((category) => {
                const art = categoryArt(`/products?category=${category.slug}`);
                return (
                  <button key={category.id} className="pick-card" type="button" disabled={selected.length >= 12} onClick={() => onCategories([...selectedIds, category.id])}>
                    {art ? <img src={art} alt="" /> : <span className="pick-empty">{category[editLocale].trim().charAt(0)}</span>}
                    <span>{categoryLabel(category, categories, editLocale)}</span>
                    <Plus className="icon" aria-hidden="true" />
                  </button>
                );
              })}
              {matches.length === 0 ? <p className="hint">{categories.length ? (ar ? 'لا توجد تصنيفات مطابقة.' : 'No matching categories.') : (ar ? 'لا توجد تصنيفات منشورة.' : 'No published categories.')}</p> : null}
            </div>
            <div className="home-actions">
              <a className="text-link" href={`/${locale}/admin/categories`}>{ar ? 'إدارة التصنيفات' : 'Manage categories'}</a>
              {selected.length >= 12 ? <span className="hint">{ar ? 'الحد ١٢ قسم' : '12 sections maximum'}</span> : null}
            </div>
          </>
        )}
      </div>

      {dirty ? (
        <div className="home-save">
          <span>{ar ? 'في تعديلات لم تُنشر' : 'Unpublished changes'}</span>
          <button className="btn btn-ink" type="button" disabled={pending} onClick={onSave}>
            {pending ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? 'حفظ ونشر' : 'Save and publish')}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function SectionPicker({
  ar,
  icon: Icon,
  heading,
  hint,
  addHref,
  addLabel,
  enabled,
  onToggle,
  title,
  body,
  cta,
  ctaLabel,
  ctaPlaceholder,
  onTitle,
  onBody,
  onCta,
  ids,
  visible,
  matches,
  query,
  onQuery,
  limit,
  selectedText,
  autoText,
  onPageLabel,
  countLabel,
  searchLabel,
  chooseLabel,
  emptyText,
  onLimit,
  onRemove,
  onAdd,
  dirty,
  pending,
  onSave,
}: {
  ar: boolean;
  icon: typeof Home;
  heading: string;
  hint: string;
  addHref: string;
  addLabel: string;
  enabled: boolean;
  onToggle: () => void;
  title: string;
  body: string;
  cta: string;
  ctaLabel: string;
  ctaPlaceholder: string;
  onTitle: (value: string) => void;
  onBody: (value: string) => void;
  onCta: (value: string) => void;
  ids: string[];
  visible: PickItem[];
  matches: PickItem[];
  query: string;
  onQuery: (value: string) => void;
  limit: string;
  selectedText: string;
  autoText: string;
  onPageLabel: string;
  countLabel: string;
  searchLabel: string;
  chooseLabel: string;
  emptyText: string;
  onLimit: (value: string) => void;
  onRemove: (id: string) => void;
  onAdd: (id: string) => void;
  dirty: boolean;
  pending: boolean;
  onSave: () => void;
}) {
  return (
    <section className="home-form" role="tabpanel">
      <div className="home-toolbar">
        <div>
          <h2><Icon className="icon" aria-hidden="true" />{heading}</h2>
          <p className="hint">{hint}</p>
        </div>
        <a className="btn btn-ink" href={addHref}>
          <Plus className="icon" aria-hidden="true" />
          {addLabel}
        </a>
      </div>
      <div className="home-actions">
        <button className="btn btn-outline" type="button" onClick={onToggle}>{enabled ? (ar ? 'إخفاء القسم' : 'Hide section') : (ar ? 'إظهار القسم' : 'Show section')}</button>
        <span className={enabled ? 'pill pill-ok' : 'pill pill-warn'}>{enabled ? (ar ? 'ظاهر' : 'Visible') : (ar ? 'مخفي' : 'Hidden')}</span>
      </div>
      <label className="field">
        {ar ? 'العنوان' : 'Title'}
        <input value={title} onChange={(event) => onTitle(event.target.value)} />
      </label>
      <label className="field">
        {ar ? 'النص' : 'Text'}
        <textarea value={body} onChange={(event) => onBody(event.target.value)} />
      </label>
      <label className="field">
        {ctaLabel}
        <input value={cta} placeholder={ctaPlaceholder} onChange={(event) => onCta(event.target.value)} />
      </label>
      <p className="hint">{ids.length ? selectedText : autoText}</p>
      <h3>{onPageLabel}</h3>
      <div className="pick-grid">
        {visible.map((item) => (
          <div key={item.id} className="pick-card is-on">
            {item.image ? <img src={item.image} alt="" /> : <span className="pick-empty" />}
            <span>{item.name}</span>
            {ids.length ? (
              <button type="button" aria-label={ar ? 'إزالة' : 'Remove'} onClick={() => onRemove(item.id)}>
                <Trash2 className="icon" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ))}
        {visible.length === 0 ? <p className="hint">{emptyText}</p> : null}
      </div>
      {ids.length === 0 ? (
        <label className="field">
          {countLabel}
          <input type="number" dir="ltr" inputMode="numeric" min={1} max={100} step={1} value={limit} onChange={(event) => {
            const value = event.target.value;
            if (value !== '' && !/^\d{1,3}$/.test(value)) return;
            onLimit(value);
          }} />
        </label>
      ) : null}
      <label className="field">
        {searchLabel}
        <input value={query} onChange={(event) => onQuery(event.target.value)} />
      </label>
      <h3>{chooseLabel}</h3>
      <div className="pick-grid pick-scroll">
        {matches.map((item) => (
          <button key={item.id} className="pick-card" type="button" disabled={ids.length >= 100} onClick={() => onAdd(item.id)}>
            {item.image ? <img src={item.image} alt="" /> : <span className="pick-empty" />}
            <span>{item.name}</span>
            <Plus className="icon" aria-hidden="true" />
          </button>
        ))}
      </div>
      {dirty ? (
        <div className="home-save">
          <span>{ar ? 'في تعديلات لم تُنشر' : 'Unpublished changes'}</span>
          <button className="btn btn-ink" type="button" disabled={pending} onClick={onSave}>
            {pending ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? 'حفظ ونشر' : 'Save and publish')}
          </button>
        </div>
      ) : null}
    </section>
  );
}

