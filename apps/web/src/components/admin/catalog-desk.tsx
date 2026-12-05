'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, ExternalLink, Pencil, Plus, Search, X } from 'lucide-react';
import { isSafeSlug, normalizeSlug } from '@alsakr/contracts';
import { toast } from '@/components/admin/toast';
import { staffFetch, StaffApiError } from '@/lib/staff-api';

type Locale = 'ar' | 'en';
type Resource = 'products' | 'services' | 'projects' | 'albums';
type StatusFilter = 'all' | 'published' | 'draft';
type KindFilter = 'all' | 'PROJECT' | 'PREVIOUS_WORK';

type Translation = {
  locale: Locale;
  slug?: string;
  name?: string;
  title?: string;
  summary?: string;
  description?: string;
  body?: string;
  seoTitle?: string;
  seoDescription?: string;
  status?: string;
  specs?: unknown;
};

type MediaLink = {
  mediaId?: string;
  isPrimary?: boolean;
  media?: { id?: string; storageKey?: string };
};

type Item = {
  id: string;
  revision: number;
  sortOrder?: number;
  archivedAt?: string | null;
  price?: string | null;
  currency?: string;
  showPrice?: boolean;
  featured?: boolean;
  categoryId?: string | null;
  kind?: 'PROJECT' | 'PREVIOUS_WORK';
  year?: number | null;
  location?: string | null;
  coverMediaId?: string | null;
  translations?: Translation[];
  media?: MediaLink[];
};

type CategoryRow = {
  id: string;
  parentId?: string | null;
  sortOrder?: number;
  translations?: { locale: Locale; name?: string }[];
};

type DraftFields = {
  slug: string;
  name: string;
  title: string;
  summary: string;
  description: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  specsText: string;
};

type Facts = {
  sortOrder: string;
  price: string;
  currency: string;
  showPrice: boolean;
  featured: boolean;
  categoryId: string;
  kind: 'PROJECT' | 'PREVIOUS_WORK';
  year: string;
  location: string;
  coverMediaId: string;
};

const MONEY = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/;

function priceDraft(value: string) {
  if (value === '') return '';
  let next = value;
  if (/e/i.test(next)) {
    const amount = Number(next);
    if (!Number.isFinite(amount) || amount < 0) return null;
    next = amount.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  }
  if (!/^\d{1,12}(?:\.\d{0,2})?$/.test(next)) return null;
  if (next.length > 1 && next.startsWith('0') && !next.startsWith('0.')) return null;
  return next;
}

const COPY: Record<Resource, { ar: string; en: string; blurbAr: string; blurbEn: string; newAr: string; newEn: string }> = {
  products: {
    ar: 'المنتجات',
    en: 'Products',
    blurbAr: 'المنتجات وأسعارها والقسم الذي تظهر تحته في المتجر.',
    blurbEn: 'Products, their prices, and the shop section they appear under.',
    newAr: 'منتج جديد',
    newEn: 'New product',
  },
  services: {
    ar: 'الخدمات',
    en: 'Services',
    blurbAr: 'الخدمات الظاهرة في الموقع، ومنها ما يُعرض في الصفحة الرئيسية.',
    blurbEn: 'Services on the site, including the ones shown on the homepage.',
    newAr: 'خدمة جديدة',
    newEn: 'New service',
  },
  projects: {
    ar: 'المشروعات',
    en: 'Projects',
    blurbAr: 'المشروعات والأعمال السابقة، مع السنة والمكان.',
    blurbEn: 'Projects and previous work, with year and place.',
    newAr: 'مشروع جديد',
    newEn: 'New project',
  },
  albums: {
    ar: 'المعرض',
    en: 'Gallery',
    blurbAr: 'ألبومات المعرض وصور الغلاف.',
    blurbEn: 'Gallery albums and their cover photos.',
    newAr: 'ألبوم جديد',
    newEn: 'New album',
  },
};

function text(locale: Locale, ar: string, en: string) {
  return locale === 'ar' ? ar : en;
}

function emptyDraft(): DraftFields {
  return { slug: '', name: '', title: '', summary: '', description: '', body: '', seoTitle: '', seoDescription: '', specsText: '' };
}

function blankFacts(featured = false): Facts {
  return {
    sortOrder: '0',
    price: '',
    currency: 'EGP',
    showPrice: true,
    featured,
    categoryId: '',
    kind: 'PROJECT',
    year: '',
    location: '',
    coverMediaId: '',
  };
}

function decimalParts(value: { s?: unknown; e?: unknown; d?: unknown }) {
  if (typeof value.s !== 'number' || typeof value.e !== 'number' || !Array.isArray(value.d)) return null;
  if (!value.d.every((part) => typeof part === 'number' && Number.isInteger(part))) return null;
  const digits = value.d.map((part, index) => (index === 0 ? String(part) : String(part).padStart(7, '0'))).join('');
  if (!/^\d+$/.test(digits)) return null;
  const sign = value.s < 0 ? '-' : '';
  const point = value.e + 1;
  if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits.replace(/0+$/, '') || '0'}`;
  if (point >= digits.length) return `${sign}${digits}${'0'.repeat(point - digits.length)}`;
  const whole = digits.slice(0, point);
  const fraction = digits.slice(point).replace(/0+$/, '');
  return fraction ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}

function plainAmount(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'string') {
    const amount = Number(value);
    return Number.isFinite(amount) ? String(amount) : value;
  }
  if (typeof value === 'object') {
    const record = value as { amount?: unknown; s?: unknown; e?: unknown; d?: unknown };
    if ('amount' in record) return plainAmount(record.amount);
    return decimalParts(record) ?? '';
  }
  return '';
}

function specsToText(value: unknown) {
  if (!Array.isArray(value)) return '';
  return value
    .map((row) => {
      if (!row || typeof row !== 'object') return '';
      const label = String((row as { label?: string }).label ?? '').trim();
      const specValue = String((row as { value?: string }).value ?? '').trim();
      return label && specValue ? `${label}: ${specValue}` : '';
    })
    .filter(Boolean)
    .join('\n');
}

function textToSpecs(value: string) {
  return value.split('\n').flatMap((line) => {
    const index = line.indexOf(':');
    if (index < 1) return [];
    const label = line.slice(0, index).trim();
    const specValue = line.slice(index + 1).trim();
    return label && specValue ? [{ label, value: specValue }] : [];
  });
}

function draftFrom(item: Translation | undefined): DraftFields {
  return {
    slug: String(item?.slug ?? ''),
    name: String(item?.name ?? ''),
    title: String(item?.title ?? ''),
    summary: String(item?.summary ?? ''),
    description: String(item?.description ?? ''),
    body: String(item?.body ?? ''),
    seoTitle: String(item?.seoTitle ?? ''),
    seoDescription: String(item?.seoDescription ?? ''),
    specsText: specsToText(item?.specs),
  };
}

function translationOf(row: { translations?: Translation[] }, locale: Locale) {
  return row.translations?.find((item) => item.locale === locale);
}

function labelOf(row: Item, locale: Locale) {
  const preferred = translationOf(row, locale);
  const other = translationOf(row, locale === 'ar' ? 'en' : 'ar');
  return String(preferred?.name || preferred?.title || other?.name || other?.title || preferred?.slug || row.id);
}

function slugOf(row: Item, locale: Locale) {
  return String(translationOf(row, locale)?.slug || translationOf(row, locale === 'ar' ? 'en' : 'ar')?.slug || '');
}

function isPublished(row: Item) {
  return (row.translations ?? []).some((item) => item.status === 'PUBLISHED');
}

function imageOf(row: Item) {
  const links = row.media ?? [];
  const cover = links.find((link) => link.mediaId && link.mediaId === row.coverMediaId);
  const primary = links.find((link) => link.isPrimary) ?? cover ?? links[0];
  const key = primary?.media?.storageKey;
  return key ? `/media/${key}/w480.webp` : null;
}

function publicHref(resource: Resource, row: Item, locale: Locale) {
  const slug = resource === 'albums'
    ? String(translationOf(row, 'en')?.slug || translationOf(row, 'ar')?.slug || '')
    : slugOf(row, locale);
  if (!slug) return null;
  if (resource === 'products') return `/${locale}/products/${encodeURIComponent(slug)}`;
  if (resource === 'services') return `/${locale}/services/${encodeURIComponent(slug)}`;
  if (resource === 'albums') return `/${locale}/gallery/${encodeURIComponent(slug)}`;
  const path = row.kind === 'PREVIOUS_WORK' ? 'previous-work' : 'projects';
  return `/${locale}/${path}/${encodeURIComponent(slug)}`;
}

function categoryLabel(row: CategoryRow, categories: CategoryRow[], locale: Locale) {
  const name = String(translationOf(row, locale)?.name || translationOf(row, locale === 'ar' ? 'en' : 'ar')?.name || row.id);
  const parent = categories.find((item) => item.id === row.parentId);
  if (!parent) return name;
  const parentName = String(translationOf(parent, locale)?.name || translationOf(parent, locale === 'ar' ? 'en' : 'ar')?.name || '');
  return parentName ? `${parentName} / ${name}` : name;
}

async function loadAll<T>(path: string) {
  const pageSize = 100;
  const first = await staffFetch<{ items: T[]; total: number }>(`${path}?page=1&pageSize=${pageSize}`);
  const items = [...first.items];
  const pages = Math.ceil((first.total || items.length) / pageSize);
  for (let page = 2; page <= pages; page += 1) {
    const next = await staffFetch<{ items: T[] }>(`${path}?page=${page}&pageSize=${pageSize}`);
    items.push(...next.items);
  }
  return items;
}

function Thumb({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return <span className="cat-thumb cat-thumb-fallback" aria-hidden="true">{name.trim().charAt(0) || '•'}</span>;
  }
  return <img className="cat-thumb" src={src} alt="" onError={() => setFailed(true)} />;
}

function LocaleMarks({ row }: { row: Item }) {
  return (
    <span className="cat-marks">
      {(['ar', 'en'] as const).map((code) => {
        const published = translationOf(row, code)?.status === 'PUBLISHED';
        return <span key={code} className={published ? 'pill pill-ok' : 'pill pill-warn'}>{code}</span>;
      })}
    </span>
  );
}

export function CatalogDesk({ locale, resource }: { locale: Locale; resource: Resource }) {
  const copy = COPY[resource];
  const linkFromEnglish = resource === 'projects' || resource === 'services' || resource === 'albums';
  const reorderable = resource === 'projects' || resource === 'services';
  const headingKey = resource === 'projects' || resource === 'albums' ? 'title' : 'name';
  const richKey = resource === 'products' ? 'description' : resource === 'albums' ? null : 'body';
  const [rows, setRows] = useState<Item[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [kind, setKind] = useState<KindFilter>('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState<Item | null>(null);
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [saving, setSaving] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [facts, setFacts] = useState<Facts>(blankFacts());
  const [draft, setDraft] = useState<Record<Locale, DraftFields>>({ ar: emptyDraft(), en: emptyDraft() });
  const fileRef = useRef<HTMLInputElement>(null);

  async function reload() {
    const [items, cats] = await Promise.all([
      loadAll<Item>(`/admin/${resource}`),
      resource === 'products' ? loadAll<CategoryRow>('/admin/categories').catch(() => []) : Promise.resolve([]),
    ]);
    setRows(items);
    setCategories(cats);
    return items;
  }

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setQuery('');
    setFilter('all');
    setFeaturedOnly(false);
    setKind('all');
    setPage(1);
    setEditing(false);
    setLoadError('');
    const openNew = resource !== 'products' && new URLSearchParams(window.location.search).get('new') === '1';
    Promise.all([
      loadAll<Item>(`/admin/${resource}`),
      resource === 'products' ? loadAll<CategoryRow>('/admin/categories').catch(() => [] as CategoryRow[]) : Promise.resolve([] as CategoryRow[]),
    ])
      .then(([items, cats]) => {
        if (!active) return;
        setRows(items);
        setCategories(cats);
        setLoaded(true);
        if (!openNew) return;
        setCurrent(null);
        setEditLocale(locale);
        setFacts(blankFacts(resource === 'services' || resource === 'projects'));
        setDraft({ ar: emptyDraft(), en: emptyDraft() });
        setEditing(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Error');
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [resource, locale]);

  const needle = query.trim().toLowerCase();

  function categoryTitle(categoryId: string | null | undefined) {
    const category = categories.find((item) => item.id === categoryId);
    return category ? categoryLabel(category, categories, locale) : '';
  }

  function matchesQuery(row: Item) {
    if (!needle) return true;
    const fields = (row.translations ?? []).flatMap((item) => [item.name, item.title, item.slug, item.summary, item.description]);
    const extra = [row.location, row.year ? String(row.year) : '', plainAmount(row.price), categoryTitle(row.categoryId)];
    return [...fields, ...extra].some((value) => String(value ?? '').toLowerCase().includes(needle));
  }

  function passes(row: Item) {
    if (filter === 'published' && !isPublished(row)) return false;
    if (filter === 'draft' && isPublished(row)) return false;
    if (featuredOnly && !row.featured) return false;
    if (resource === 'projects' && kind !== 'all' && row.kind !== kind) return false;
    return matchesQuery(row);
  }

  const visible = rows.filter(passes).sort((a, b) => (
    resource === 'products'
      ? labelOf(a, locale).localeCompare(labelOf(b, locale), locale)
      : (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || labelOf(a, locale).localeCompare(labelOf(b, locale), locale)
  ));
  const pageSize = 12;
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = resource === 'products' ? visible.slice((currentPage - 1) * pageSize, currentPage * pageSize) : visible;

  function applyRow(row: Item | null) {
    setCurrent(row);
    setFacts({
      sortOrder: String(row?.sortOrder ?? 0),
      price: plainAmount(row?.price),
      currency: row?.currency ?? 'EGP',
      showPrice: row?.showPrice ?? true,
      featured: row?.featured ?? false,
      categoryId: row?.categoryId ?? '',
      kind: row?.kind ?? 'PROJECT',
      year: row?.year ? String(row.year) : '',
      location: row?.location ?? '',
      coverMediaId: row?.coverMediaId ?? '',
    });
    setDraft({
      ar: draftFrom(row?.translations?.find((item) => item.locale === 'ar')),
      en: draftFrom(row?.translations?.find((item) => item.locale === 'en')),
    });
  }

  function openEditor(row: Item | null) {
    setEditLocale(locale);
    applyRow(row);
    setEditing(true);
  }

  function setField(field: keyof DraftFields, value: string) {
    setDraft((state) => ({ ...state, [editLocale]: { ...state[editLocale], [field]: value } }));
  }

  function remember(saved: Item) {
    setCurrent(saved);
    setFacts((state) => ({ ...state, coverMediaId: saved.coverMediaId ?? state.coverMediaId }));
    setRows((list) => {
      const index = list.findIndex((item) => item.id === saved.id);
      if (index < 0) return [saved, ...list];
      const next = list.slice();
      next[index] = saved;
      return next;
    });
  }

  async function save() {
    const translations: Record<string, unknown>[] = [];
    for (const code of ['ar', 'en'] as const) {
      const item = draft[code];
      const heading = item[headingKey].trim();
      const rich = richKey ? item[richKey].trim() : '';
      const slug = resource === 'products'
        ? normalizeSlug(heading)
        : linkFromEnglish
          ? normalizeSlug(draft.en[headingKey].trim())
          : item.slug.trim();
      const needsRich = Boolean(richKey);
      const empty = resource === 'products' || linkFromEnglish ? !heading && (!needsRich || !rich) : !slug && !heading && !rich;
      if (empty) continue;
      if (resource === 'products' && (!heading || !rich || !isSafeSlug(slug))) {
        toast(!heading || !rich
          ? text(locale, 'أدخل الاسم والوصف معًا لكل لغة.', 'Enter the name and description together for each language.')
          : text(locale, 'الاسم لا يصلح رابطًا للمنتج.', 'This name cannot be used as the product link.'), 'err');
        return;
      }
      if (linkFromEnglish && (!heading || (needsRich && !rich) || !isSafeSlug(slug))) {
        toast(!heading || (needsRich && !rich)
          ? text(locale, 'أدخل الاسم والنص معاً لكل لغة.', 'Enter the name and text together for each language.')
          : text(locale, 'أدخل الاسم بالإنجليزية، فهو مسار الصفحة.', 'Enter the English name. It becomes the page link.'), 'err');
        return;
      }
      if (resource !== 'products' && !linkFromEnglish && (!slug || !heading || (richKey && !rich))) {
        toast(text(
          locale,
          richKey ? 'أدخل الاسم والمسار والنص معاً لكل لغة.' : 'أدخل الاسم والمسار معاً لكل لغة.',
          richKey ? 'Enter the name, slug, and text together for each language.' : 'Enter both a name and a slug for each language.',
        ), 'err');
        return;
      }
      const payload: Record<string, unknown> = {
        locale: code,
        slug,
        [headingKey]: heading,
        seoTitle: item.seoTitle.trim(),
        seoDescription: item.seoDescription.trim(),
      };
      if (resource !== 'albums') payload.summary = item.summary.trim();
      if (resource === 'albums') payload.description = item.description.trim();
      if (richKey) payload[richKey] = rich;
      if (resource === 'products') payload.specs = textToSpecs(item.specsText);
      translations.push(payload);
    }
    if (translations.length === 0) {
      toast(resource === 'products'
        ? text(locale, 'أدخل الاسم والوصف لإحدى اللغتين على الأقل.', 'Enter a name and description in at least one language.')
        : linkFromEnglish
          ? text(locale, 'أدخل الاسم والنص لإحدى اللغتين على الأقل.', 'Enter a name and text in at least one language.')
          : text(locale, 'أدخل الاسم والمسار لإحدى اللغتين على الأقل.', 'Enter a name and slug in at least one language.'), 'err');
      return;
    }
    const nextOrder = rows.reduce((max, row) => Math.max(max, row.sortOrder ?? 0), 0) + 1;
    const sortOrder = resource === 'albums'
      ? Math.min(100000, Math.max(0, Number(facts.sortOrder) || 0))
      : resource === 'products' || reorderable
        ? Math.min(100000, current?.sortOrder ?? nextOrder)
        : Math.min(100000, Math.max(0, Number(facts.sortOrder) || 0));
    const parent: Record<string, unknown> = { sortOrder };
    if (resource === 'products') {
      const price = facts.price.trim().replace(/\.$/, '');
      if (price && !MONEY.test(price)) {
        toast(text(locale, 'السعر غير صالح.', 'The price is not valid.'), 'err');
        return;
      }
      const currency = facts.currency.trim().toUpperCase() || 'EGP';
      if (price && !/^[A-Z]{3}$/.test(currency)) {
        toast(text(locale, 'العملة ثلاثة أحرف، مثل EGP.', 'Currency is three letters, such as EGP.'), 'err');
        return;
      }
      parent.categoryId = facts.categoryId || null;
      parent.price = price || null;
      parent.currency = currency;
      parent.showPrice = facts.showPrice;
      parent.featured = facts.featured;
    }
    if (resource === 'services') parent.featured = facts.featured;
    if (resource === 'projects') {
      const year = facts.year.trim();
      const yearNumber = Number(year);
      if (year && (!Number.isInteger(yearNumber) || yearNumber < 1900 || yearNumber > 2100)) {
        toast(text(locale, 'السنة غير صالحة.', 'The year is not valid.'), 'err');
        return;
      }
      parent.kind = facts.kind;
      parent.featured = facts.featured;
      parent.year = year ? yearNumber : null;
      parent.location = facts.location.trim() || null;
    }
    if (resource === 'albums') parent.coverMediaId = facts.coverMediaId || null;
    setSaving(true);
    try {
      const saved = current
        ? await staffFetch<Item>(`/admin/${resource}/${current.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ ...parent, revision: current.revision, translations }),
          })
        : await staffFetch<Item>(`/admin/${resource}`, {
            method: 'POST',
            body: JSON.stringify({ ...parent, translations }),
          });
      await reload();
      applyRow(saved);
      toast(text(locale, 'تم الحفظ.', 'Saved.'));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function setAllPrices(showPrice: boolean) {
    setSaving(true);
    try {
      await staffFetch('/admin/products/prices', { method: 'POST', body: JSON.stringify({ showPrice }) });
      const items = await reload();
      setCurrent((row) => (row ? items.find((item) => item.id === row.id) ?? row : row));
      setFacts((state) => ({ ...state, showPrice }));
      toast(showPrice
        ? text(locale, 'تم إظهار سعر كل المنتجات.', 'Prices are now shown on every product.')
        : text(locale, 'تم إخفاء سعر كل المنتجات.', 'Prices are now hidden on every product.'));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    if (!current) return;
    setSaving(true);
    try {
      const saved = await staffFetch<Item>(`/admin/${resource}/${current.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ locale: editLocale, revision: current.revision }),
      });
      await reload();
      applyRow(saved);
      toast(text(locale, 'تم النشر.', 'Published.'));
    } catch (error) {
      toast(error instanceof StaffApiError ? error.message : error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function upload(file: File) {
    if (!current) return;
    setSaving(true);
    try {
      const body = new FormData();
      body.set('file', file);
      const asset = await staffFetch<{ id: string }>('/admin/media/upload', { method: 'POST', body });
      const saved = await staffFetch<Item>(`/admin/${resource}/${current.id}/media`, {
        method: 'POST',
        body: JSON.stringify({ mediaId: asset.id, isPrimary: (current.media?.length ?? 0) === 0 }),
      });
      remember(saved);
      toast(text(locale, 'أُضيفت الصورة.', 'Photo added.'));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setSaving(false);
    }
  }

  const publishedCount = rows.filter(isPublished).length;
  const stats = resource === 'projects'
    ? [
        { label: text(locale, 'مشروعات', 'Projects'), value: rows.filter((row) => row.kind !== 'PREVIOUS_WORK').length },
        { label: text(locale, 'أعمال سابقة', 'Previous work'), value: rows.filter((row) => row.kind === 'PREVIOUS_WORK').length },
        { label: text(locale, 'منشور', 'Published'), value: publishedCount },
      ]
    : resource === 'albums'
      ? [
          { label: text(locale, 'الألبومات', 'Albums'), value: rows.length },
          { label: text(locale, 'الصور', 'Photos'), value: rows.reduce((sum, row) => sum + (row.media?.length ?? 0), 0) },
          { label: text(locale, 'منشور', 'Published'), value: publishedCount },
        ]
      : [
          { label: copy[locale === 'ar' ? 'ar' : 'en'], value: rows.length },
          { label: text(locale, resource === 'products' ? 'الرئيسية' : 'مميز', resource === 'products' ? 'Homepage' : 'Featured'), value: rows.filter((row) => row.featured).length },
          { label: text(locale, 'منشور', 'Published'), value: publishedCount },
        ];

  const filters: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: text(locale, `الكل ${rows.length}`, `All ${rows.length}`) },
    { id: 'published', label: text(locale, `منشور ${publishedCount}`, `Published ${publishedCount}`) },
    { id: 'draft', label: text(locale, `مسودة ${rows.length - publishedCount}`, `Draft ${rows.length - publishedCount}`) },
  ];

  async function moveRow(row: Item, direction: -1 | 1) {
    const ordered = [...rows].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || labelOf(a, locale).localeCompare(labelOf(b, locale), locale));
    const shown = ordered.filter(passes);
    const index = shown.findIndex((item) => item.id === row.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= shown.length) return;
    const nextShown = shown.slice();
    const [picked] = nextShown.splice(index, 1);
    if (!picked) return;
    nextShown.splice(target, 0, picked);
    const shownIds = new Set(shown.map((item) => item.id));
    let cursor = 0;
    const ids = ordered.map((item) => {
      if (!shownIds.has(item.id)) return item.id;
      const next = nextShown[cursor];
      cursor += 1;
      return next?.id ?? item.id;
    });
    const previous = rows;
    setOrdering(true);
    setRows((list) => list.map((item) => {
      const order = ids.indexOf(item.id);
      return order < 0 ? item : { ...item, sortOrder: order };
    }));
    try {
      await staffFetch(`/admin/${resource}/reorder`, { method: 'POST', body: JSON.stringify({ ids }) });
    } catch (error) {
      setRows(previous);
      toast(error instanceof Error ? error.message : 'Error', 'err');
      setOrdering(false);
      return;
    }
    try {
      await reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setOrdering(false);
    }
  }

  function renderItem(row: Item, index = 0) {
    const href = publicHref(resource, row, locale);
    const other = locale === 'ar' ? 'en' : 'ar';
    const otherName = String(translationOf(row, other)?.name || translationOf(row, other)?.title || '');
    const slug = slugOf(row, locale);
    const photos = row.media?.length ?? 0;
    const price = resource === 'products'
      ? !row.price
        ? text(locale, 'بدون سعر', 'No price')
        : row.showPrice === false
          ? text(locale, `${plainAmount(row.price)} مخفي`, `${plainAmount(row.price)} hidden`)
          : `${plainAmount(row.price)} ${row.currency || 'EGP'}`
      : '';
    return (
      <div className="cat-row" key={row.id}>
        <button className="cat-open" type="button" onClick={() => openEditor(row)}>
          <Thumb src={imageOf(row)} name={labelOf(row, locale)} />
          <span className="cat-copy">
            <strong>{labelOf(row, locale)}</strong>
            {otherName && otherName !== labelOf(row, locale) ? <em>{otherName}</em> : null}
            <span className="cat-meta">
              {resource === 'products' && categoryTitle(row.categoryId) ? <span>{categoryTitle(row.categoryId)}</span> : null}
              {resource !== 'products' && !linkFromEnglish && slug ? <code dir="ltr">{slug}</code> : null}
              <LocaleMarks row={row} />
              {row.featured ? <span className="pill">{text(locale, resource === 'products' ? 'الرئيسية' : 'مميز', resource === 'products' ? 'Homepage' : 'Featured')}</span> : null}
              {resource === 'projects' ? <span>{row.kind === 'PREVIOUS_WORK' ? text(locale, 'عمل سابق', 'Previous work') : text(locale, 'مشروع', 'Project')}</span> : null}
              {resource === 'projects' && row.year ? <span>{row.year}</span> : null}
              {resource === 'projects' && row.location ? <span>{row.location}</span> : null}
              {resource === 'albums' ? <span>{text(locale, `${photos} صور`, `${photos} photo${photos === 1 ? '' : 's'}`)}</span> : null}
              {row.archivedAt ? <span className="pill">{text(locale, 'مؤرشف', 'Archived')}</span> : null}
            </span>
          </span>
        </button>
        <div className="cat-actions">
          {reorderable ? (
            <>
              <button className="icon-btn" type="button" disabled={ordering || index <= 0} aria-label={text(locale, 'أعلى', 'Move up')} onClick={() => void moveRow(row, -1)}>
                <ChevronUp className="icon" aria-hidden="true" />
              </button>
              <button className="icon-btn" type="button" disabled={ordering || index >= visible.length - 1} aria-label={text(locale, 'أسفل', 'Move down')} onClick={() => void moveRow(row, 1)}>
                <ChevronDown className="icon" aria-hidden="true" />
              </button>
            </>
          ) : null}
          {price ? <span className="cat-products">{price}</span> : null}
          {href ? (
            <a className="icon-btn" href={href} target="_blank" rel="noreferrer" aria-label={text(locale, 'عرض في الموقع', 'View on the site')}>
              <ExternalLink className="icon" aria-hidden="true" />
            </a>
          ) : null}
          <button className="icon-btn" type="button" aria-label={text(locale, 'تحرير', 'Edit')} onClick={() => openEditor(row)}>
            <Pencil className="icon" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const previewSlug = linkFromEnglish
    ? normalizeSlug(draft.en[headingKey].trim())
    : draft[editLocale].slug.trim();
  const previewPath = !previewSlug
    ? ''
    : resource === 'products'
      ? `/products/${previewSlug}`
      : resource === 'services'
        ? `/services/${previewSlug}`
        : resource === 'albums'
          ? `/gallery/${previewSlug}`
          : facts.kind === 'PREVIOUS_WORK'
            ? `/previous-work/${previewSlug}`
            : `/projects/${previewSlug}`;

  return (
    <div className="desk-stack">
      <header className="desk-page-head">
        <div className="desk-page-copy">
          <p className="desk-eyebrow">{text(locale, 'الكتالوج', 'Catalog')}</p>
          <h1>{text(locale, copy.ar, copy.en)}</h1>
          <p>{text(locale, copy.blurbAr, copy.blurbEn)}</p>
        </div>
        <div className="desk-page-actions">
          {resource === 'products' ? (
            <button
              className="btn btn-outline"
              type="button"
              disabled={saving || rows.length === 0}
              onClick={() => void setAllPrices(!rows.some((row) => row.showPrice !== false))}
            >
              {rows.some((row) => row.showPrice !== false)
                ? text(locale, 'إخفاء كل الأسعار', 'Hide all prices')
                : text(locale, 'إظهار كل الأسعار', 'Show all prices')}
            </button>
          ) : null}
          <button className="btn btn-ink" type="button" onClick={() => openEditor(null)}>
            <Plus className="icon" aria-hidden="true" />
            {text(locale, copy.newAr, copy.newEn)}
          </button>
        </div>
      </header>

      <div className="cat-stats">
        {stats.map((item) => (
          <p className="cat-stat" key={item.label}><span>{item.label}</span><strong>{item.value}</strong></p>
        ))}
      </div>

      <div className="desk-toolbar">
        <label className="desk-search">
          <Search className="icon" aria-hidden="true" />
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={resource === 'products' || linkFromEnglish ? text(locale, 'بحث بالاسم…', 'Search by name…') : text(locale, 'بحث بالاسم أو المسار…', 'Search name or slug…')} aria-label={text(locale, 'بحث', 'Search')} />
        </label>
        <div className="cat-filters" role="group" aria-label={text(locale, 'تصفية', 'Filter')}>
          {filters.map((item) => (
            <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => { setFilter(item.id); setPage(1); }}>{item.label}</button>
          ))}
          {resource === 'products' || resource === 'services' ? (
            <button type="button" className={featuredOnly ? 'is-active' : ''} aria-pressed={featuredOnly} onClick={() => { setFeaturedOnly((value) => !value); setPage(1); }}>
              {text(locale, resource === 'products' ? 'الصفحة الرئيسية' : 'المميز فقط', resource === 'products' ? 'Homepage' : 'Featured only')}
            </button>
          ) : null}
          {resource === 'projects' ? (
            <>
              <button type="button" className={kind === 'all' ? 'is-active' : ''} aria-pressed={kind === 'all'} onClick={() => { setKind('all'); setPage(1); }}>{text(locale, 'كل الأنواع', 'All kinds')}</button>
              <button type="button" className={kind === 'PROJECT' ? 'is-active' : ''} aria-pressed={kind === 'PROJECT'} onClick={() => { setKind('PROJECT'); setPage(1); }}>{text(locale, 'مشروعات', 'Projects')}</button>
              <button type="button" className={kind === 'PREVIOUS_WORK' ? 'is-active' : ''} aria-pressed={kind === 'PREVIOUS_WORK'} onClick={() => { setKind('PREVIOUS_WORK'); setPage(1); }}>{text(locale, 'أعمال سابقة', 'Previous work')}</button>
            </>
          ) : null}
        </div>
        <p className="desk-count">{text(locale, `${visible.length} ظاهر`, `${visible.length} shown`)}</p>
      </div>

      {loadError ? <p className="notice notice-err" role="status"><AlertCircle className="icon" aria-hidden="true" />{loadError}</p> : null}
      {!loaded ? <p className="desk-dashed">{text(locale, 'جارٍ التحميل…', 'Loading…')}</p> : null}
      {loaded && visible.length === 0 ? <p className="desk-dashed">{text(locale, 'لا توجد سجلات مطابقة.', 'No matching records.')}</p> : null}

      {loaded && visible.length > 0 ? resource === 'products' ? (
        <>
          <div className="cat-group">{pageRows.map((row) => renderItem(row))}</div>
          <div className="inbox-pager">
            <p>{text(locale, `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, visible.length)} من ${visible.length}`, `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, visible.length)} of ${visible.length}`)}</p>
            <div>
              <button className="btn btn-outline" type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>{text(locale, 'السابق', 'Previous')}</button>
              <span>{text(locale, `${currentPage} / ${pageCount}`, `${currentPage} / ${pageCount}`)}</span>
              <button className="btn btn-outline" type="button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>{text(locale, 'التالي', 'Next')}</button>
            </div>
          </div>
        </>
      ) : resource === 'albums' ? (
        <div className="album-board">
          {visible.map((row) => {
            const href = publicHref(resource, row, locale);
            return (
              <article key={row.id} className="album-card">
                <button type="button" onClick={() => openEditor(row)}>
                  <Thumb src={imageOf(row)} name={labelOf(row, locale)} />
                  <strong>{labelOf(row, locale)}</strong>
                  <span className="cat-meta">
                    <LocaleMarks row={row} />
                    <span>{text(locale, `${row.media?.length ?? 0} صور`, `${row.media?.length ?? 0} photos`)}</span>
                  </span>
                </button>
                {href ? <a href={href} target="_blank" rel="noreferrer">{text(locale, 'عرض', 'View')}</a> : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="cat-group">{visible.map((row, index) => renderItem(row, index))}</div>
      ) : null}

      {editing ? (
        <CatalogDialog
          locale={locale}
          title={current ? text(locale, `تعديل: ${labelOf(current, locale)}`, `Edit: ${labelOf(current, locale)}`) : text(locale, copy.newAr, copy.newEn)}
          onClose={() => setEditing(false)}
        >
          <form className="desk-dialog-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <div className="home-toolbar">
              <div className="home-lang" role="group" aria-label={text(locale, 'لغة التحرير', 'Editing language')}>
                <button type="button" className={editLocale === 'ar' ? 'is-active' : ''} aria-pressed={editLocale === 'ar'} onClick={() => setEditLocale('ar')}>العربية</button>
                <button type="button" className={editLocale === 'en' ? 'is-active' : ''} aria-pressed={editLocale === 'en'} onClick={() => setEditLocale('en')}>English</button>
              </div>
            </div>
            {resource === 'products' ? (
              <>
                <label>
                  {text(locale, 'القسم', 'Category')}
                  <select value={facts.categoryId} onChange={(event) => setFacts((state) => ({ ...state, categoryId: event.target.value }))}>
                    <option value="">{text(locale, 'بدون قسم', 'No category')}</option>
                    {categories
                      .slice()
                      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                      .map((row) => <option key={row.id} value={row.id}>{categoryLabel(row, categories, locale)}</option>)}
                  </select>
                </label>
                <div className="cat-facts">
                  <label>
                    {text(locale, 'السعر (اختياري)', 'Price (optional)')}
                    <input type="number" dir="ltr" lang="en" inputMode="decimal" min={0} step="0.01" placeholder={text(locale, 'يمكن تركه فارغًا', 'Leave empty if needed')} value={facts.price} onChange={(event) => {
                      const next = priceDraft(event.target.value);
                      if (next === null) return;
                      setFacts((state) => ({ ...state, price: next }));
                    }} />
                  </label>
                  <label>
                    {text(locale, 'العملة', 'Currency')}
                    <input className="input-code" dir="ltr" maxLength={3} autoComplete="off" spellCheck={false} value={facts.currency} onChange={(event) => setFacts((state) => ({ ...state, currency: event.target.value.toUpperCase() }))} />
                  </label>
                </div>
                <div className="cat-checks">
                  <label><input type="checkbox" checked={facts.showPrice} onChange={(event) => setFacts((state) => ({ ...state, showPrice: event.target.checked }))} />{text(locale, 'إظهار السعر', 'Show price')}</label>
                  <label><input type="checkbox" checked={facts.featured} onChange={(event) => setFacts((state) => ({ ...state, featured: event.target.checked }))} />{text(locale, 'يظهر في الصفحة الرئيسية', 'Show on the homepage')}</label>
                </div>
              </>
            ) : null}
            {resource === 'services' ? (
              <div className="cat-checks">
                <label><input type="checkbox" checked={facts.featured} onChange={(event) => setFacts((state) => ({ ...state, featured: event.target.checked }))} />{text(locale, 'يظهر في الصفحة الرئيسية', 'Show on the homepage')}</label>
              </div>
            ) : null}
            {resource === 'projects' ? (
              <>
                <div className="cat-facts cat-facts-3">
                  <label>
                    {text(locale, 'النوع', 'Kind')}
                    <select value={facts.kind} onChange={(event) => setFacts((state) => ({ ...state, kind: event.target.value as Facts['kind'] }))}>
                      <option value="PROJECT">{text(locale, 'مشروع', 'Project')}</option>
                      <option value="PREVIOUS_WORK">{text(locale, 'عمل سابق', 'Previous work')}</option>
                    </select>
                  </label>
                  <label>
                    {text(locale, 'السنة', 'Year')}
                    <input type="number" dir="ltr" inputMode="numeric" min={1900} max={2100} step={1} placeholder="2024" value={facts.year} onChange={(event) => {
                      const next = event.target.value;
                      if (next !== '' && !/^\d{1,4}$/.test(next)) return;
                      setFacts((state) => ({ ...state, year: next }));
                    }} />
                  </label>
                  <label>
                    {text(locale, 'المكان', 'Location')}
                    <input value={facts.location} onChange={(event) => setFacts((state) => ({ ...state, location: event.target.value }))} />
                  </label>
                </div>
                <div className="cat-checks">
                  <label><input type="checkbox" checked={facts.featured} onChange={(event) => setFacts((state) => ({ ...state, featured: event.target.checked }))} />{text(locale, 'مميز', 'Featured')}</label>
                </div>
              </>
            ) : null}
            {resource === 'albums' ? (
              <label>
                {text(locale, 'الترتيب', 'Order')}
                <input type="number" dir="ltr" inputMode="numeric" min={0} max={100000} step={1} value={facts.sortOrder} onChange={(event) => {
                  const next = event.target.value;
                  if (next !== '' && !/^\d{1,6}$/.test(next)) return;
                  setFacts((state) => ({ ...state, sortOrder: next }));
                }} />
              </label>
            ) : null}
            <fieldset className="locale-fields">
              <legend>{editLocale === 'ar' ? 'العربية' : 'English'}</legend>
              <label>
                {text(locale, 'الاسم', 'Name')}
                <input value={draft[editLocale][headingKey]} onChange={(event) => setField(headingKey, event.target.value)} />
              </label>
              {linkFromEnglish ? <p className="cat-path">{text(locale, 'رابط الصفحة يُؤخذ من الاسم الإنجليزي.', 'The page link is taken from the English name.')}</p> : null}
              {resource === 'products' || linkFromEnglish ? null : (
                <label>
                  {text(locale, 'المسار', 'Slug')}
                  <input dir="ltr" value={draft[editLocale].slug} onChange={(event) => setField('slug', event.target.value)} />
                </label>
              )}
              {resource !== 'products' && !linkFromEnglish && previewPath ? <p className="cat-path" dir="ltr">{previewPath}</p> : null}
              {resource === 'albums' && previewPath ? <p className="cat-path" dir="ltr">{`/${locale}${previewPath}`}</p> : null}
              {resource === 'albums' ? (
                <label>
                  {text(locale, 'الوصف', 'Description')}
                  <textarea className="cat-short" maxLength={500} value={draft[editLocale].description} onChange={(event) => setField('description', event.target.value)} />
                </label>
              ) : (
                <label>
                  {text(locale, 'الملخص', 'Summary')}
                  <textarea className="cat-short" maxLength={500} value={draft[editLocale].summary} onChange={(event) => setField('summary', event.target.value)} />
                </label>
              )}
              {richKey ? (
                <label>
                  {text(locale, resource === 'products' ? 'الوصف' : 'النص', resource === 'products' ? 'Description' : 'Text')}
                  <textarea value={draft[editLocale][richKey]} onChange={(event) => setField(richKey, event.target.value)} />
                </label>
              ) : null}
              {resource === 'products' ? (
                <label>
                  {text(locale, 'المواصفات (سطر لكل بند: الاسم: القيمة)', 'Specs (one per line: label: value)')}
                  <textarea className="cat-short" value={draft[editLocale].specsText} onChange={(event) => setField('specsText', event.target.value)} />
                </label>
              ) : null}
              <details className="cat-seo">
                <summary>{text(locale, 'ظهور البحث', 'Search appearance')}</summary>
                <label>
                  {text(locale, 'عنوان الظهور في البحث', 'Search title')}
                  <input maxLength={70} value={draft[editLocale].seoTitle} onChange={(event) => setField('seoTitle', event.target.value)} />
                </label>
                <label>
                  {text(locale, 'وصف الظهور في البحث', 'Search description')}
                  <textarea className="cat-short" maxLength={200} value={draft[editLocale].seoDescription} onChange={(event) => setField('seoDescription', event.target.value)} />
                </label>
              </details>
            </fieldset>
            {(current?.media?.length ?? 0) > 0 ? (
              <div className="catalog-photos">
                {current?.media?.map((link, index) => {
                  const id = link.mediaId || link.media?.id || '';
                  const src = link.media?.storageKey ? `/media/${link.media.storageKey}/w480.webp` : '';
                  const selected = resource === 'albums' && id !== '' && id === facts.coverMediaId;
                  if (!src) return null;
                  if (resource !== 'albums') return <img key={id || index} src={src} alt="" />;
                  return (
                    <button
                      key={id || index}
                      type="button"
                      className={selected ? 'is-selected' : ''}
                      aria-pressed={selected}
                      aria-label={text(locale, 'اختيار الغلاف', 'Choose cover')}
                      onClick={() => setFacts((state) => ({ ...state, coverMediaId: id }))}
                    >
                      <img src={src} alt="" />
                    </button>
                  );
                })}
              </div>
            ) : null}
            {resource === 'albums' && (current?.media?.length ?? 0) > 0 ? <p className="cat-path">{text(locale, 'الإطار الذهبي هو الغلاف. احفظ بعد اختياره.', 'The gold frame is the cover. Save after choosing it.')}</p> : null}
            {current ? (
              <>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void upload(file);
                }} />
                <button className="btn btn-outline" type="button" disabled={saving} onClick={() => fileRef.current?.click()}>
                  {text(locale, 'إضافة صورة', 'Add photo')}
                </button>
              </>
            ) : (
              <p className="cat-path">{text(locale, 'احفظ السجل أولاً، ثم أضف الصور.', 'Save the record first, then add photos.')}</p>
            )}
            <div className="home-actions">
              <button className="btn btn-ink" type="submit" disabled={saving}>{text(locale, 'حفظ', 'Save')}</button>
              {current ? (
                <button className="btn btn-outline" type="button" disabled={saving} onClick={() => void publish()}>
                  {text(locale, editLocale === 'ar' ? 'نشر العربية' : 'نشر الإنجليزية', editLocale === 'ar' ? 'Publish Arabic' : 'Publish English')}
                </button>
              ) : null}
            </div>
          </form>
        </CatalogDialog>
      ) : null}
    </div>
  );
}

function CatalogDialog({
  title,
  locale,
  onClose,
  children,
}: {
  title: string;
  locale: Locale;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    dialogRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeRef.current();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="inbox-modal" onClick={() => closeRef.current()}>
      <div
        className="inbox-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="catalog-dialog-title">{title}</h2>
          <button className="icon-btn" type="button" aria-label={text(locale, 'إغلاق', 'Close')} onClick={() => closeRef.current()}>
            <X className="icon" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
