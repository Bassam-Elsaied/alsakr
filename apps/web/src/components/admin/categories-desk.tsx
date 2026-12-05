'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ChevronDown, ExternalLink, Pencil, Plus, Search, X } from 'lucide-react';
import { categoryArt } from '@/components/public/category-art';
import { toast } from '@/components/admin/toast';
import { staffFetch, StaffApiError } from '@/lib/staff-api';

type Locale = 'ar' | 'en';
type Filter = 'all' | 'published' | 'draft';

type Translation = {
  locale: Locale;
  slug?: string;
  name?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  status?: string;
};

type Category = {
  id: string;
  revision: number;
  parentId: string | null;
  sortOrder: number;
  archivedAt?: string | null;
  translations?: Translation[];
  _count?: { products?: number };
};

const EMPTY: Record<Locale, Translation> = {
  ar: { locale: 'ar', slug: '', name: '', description: '', seoTitle: '', seoDescription: '' },
  en: { locale: 'en', slug: '', name: '', description: '', seoTitle: '', seoDescription: '' },
};

function text(locale: Locale, ar: string, en: string) {
  return locale === 'ar' ? ar : en;
}

function translationOf(row: Category, locale: Locale) {
  return row.translations?.find((item) => item.locale === locale);
}

function nameOf(row: Category, locale: Locale) {
  return String(translationOf(row, locale)?.name || translationOf(row, locale === 'ar' ? 'en' : 'ar')?.name || translationOf(row, locale)?.slug || row.id);
}

function slugOf(row: Category, locale: Locale) {
  return String(translationOf(row, locale)?.slug || translationOf(row, locale === 'ar' ? 'en' : 'ar')?.slug || '');
}

function isPublished(row: Category) {
  return (row.translations ?? []).some((item) => item.status === 'PUBLISHED');
}

function byOrder(locale: Locale) {
  return (a: Category, b: Category) => a.sortOrder - b.sortOrder || nameOf(a, locale).localeCompare(nameOf(b, locale), locale);
}

function descendantIds(id: string, rows: Category[]) {
  const ids = new Set<string>();
  const walk = (current: string) => {
    for (const row of rows) {
      if (row.parentId === current && !ids.has(row.id)) {
        ids.add(row.id);
        walk(row.id);
      }
    }
  };
  walk(id);
  return ids;
}

function productTotals(rows: Category[]) {
  const totals = new Map<string, number>();
  const visit = (id: string): number => {
    const cached = totals.get(id);
    if (cached !== undefined) return cached;
    totals.set(id, 0);
    const row = rows.find((item) => item.id === id);
    let total = row?._count?.products ?? 0;
    for (const child of rows) {
      if (child.parentId === id) total += visit(child.id);
    }
    totals.set(id, total);
    return total;
  };
  for (const row of rows) visit(row.id);
  return totals;
}

function matchesQuery(row: Category, query: string) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return (row.translations ?? []).some((item) =>
    String(item.name ?? '').toLowerCase().includes(needle) || String(item.slug ?? '').toLowerCase().includes(needle),
  );
}

function matchesFilter(row: Category, filter: Filter) {
  if (filter === 'all') return true;
  return filter === 'published' ? isPublished(row) : !isPublished(row);
}

async function loadCategories() {
  const pageSize = 100;
  const first = await staffFetch<{ items: Category[]; total: number }>(`/admin/categories?page=1&pageSize=${pageSize}`);
  const items = [...first.items];
  const pages = Math.ceil((first.total || items.length) / pageSize);
  for (let page = 2; page <= pages; page += 1) {
    const next = await staffFetch<{ items: Category[] }>(`/admin/categories?page=${page}&pageSize=${pageSize}`);
    items.push(...next.items);
  }
  return items;
}

function Thumb({ slug, name }: { slug: string; name: string }) {
  const src = slug ? categoryArt(`/products?category=${slug}`) : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return <span className="cat-thumb cat-thumb-fallback" aria-hidden="true">{name.trim().charAt(0) || '•'}</span>;
  }
  return <img className="cat-thumb" src={src} alt="" onError={() => setFailed(true)} />;
}

function LocaleMarks({ row }: { row: Category }) {
  return (
    <span className="cat-marks">
      {(['ar', 'en'] as const).map((code) => {
        const published = translationOf(row, code)?.status === 'PUBLISHED';
        return <span key={code} className={published ? 'pill pill-ok' : 'pill pill-warn'}>{code}</span>;
      })}
    </span>
  );
}

export function CategoriesDesk({ locale }: { locale: Locale }) {
  const [rows, setRows] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState<Category | null>(null);
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [saving, setSaving] = useState(false);
  const [facts, setFacts] = useState({ parentId: '', sortOrder: '0' });
  const [draft, setDraft] = useState<Record<Locale, Translation>>(EMPTY);

  async function reload() {
    const items = await loadCategories();
    setRows(items);
    return items;
  }

  useEffect(() => {
    let active = true;
    loadCategories()
      .then((items) => {
        if (!active) return;
        setRows(items);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Error');
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(() => productTotals(rows), [rows]);
  const roots = useMemo(
    () => rows.filter((row) => !row.parentId || !rows.some((item) => item.id === row.parentId)).sort(byOrder(locale)),
    [rows, locale],
  );
  const needle = query.trim();

  function lineage(row: Category, guard = new Set<string>()): boolean {
    if (guard.has(row.id)) return false;
    const next = new Set(guard);
    next.add(row.id);
    if (matchesQuery(row, needle) && matchesFilter(row, filter)) return true;
    return rows.some((item) => item.parentId === row.id && lineage(item, next));
  }

  function kids(parentId: string, inheritedQuery: boolean) {
    return rows.filter((row) => row.parentId === parentId).sort(byOrder(locale)).filter((child) => {
      const self = matchesFilter(child, filter) && (!needle || inheritedQuery || matchesQuery(child, needle));
      return self || lineage(child);
    });
  }

  const groups = roots.flatMap((root) => {
    if (!lineage(root)) return [];
    return [{
      root,
      rootHit: matchesQuery(root, needle) && matchesFilter(root, filter),
      branch: rows.filter((row) => row.parentId === root.id).length,
    }];
  });

  function countShown(nodes: Category[], inheritedQuery: boolean): number {
    return nodes.reduce((sum, node) => {
      const inherited = inheritedQuery || matchesQuery(node, needle);
      return sum + 1 + countShown(kids(node.id, inherited), inherited);
    }, 0);
  }

  const publishedCount = rows.filter(isPublished).length;
  const childCount = rows.length - roots.length;
  const shown = countShown(groups.map((group) => group.root), false);

  function applyRow(row: Category | null, parentId = '') {
    setCurrent(row);
    setFacts({
      parentId: row?.parentId ?? parentId,
      sortOrder: String(row?.sortOrder ?? 0),
    });
    setDraft({
      ar: { ...EMPTY.ar, ...(row?.translations?.find((item) => item.locale === 'ar') ?? {}) },
      en: { ...EMPTY.en, ...(row?.translations?.find((item) => item.locale === 'en') ?? {}) },
    });
  }

  function openEditor(row: Category | null, parentId = '') {
    setEditLocale(locale);
    applyRow(row, parentId);
    setEditing(true);
  }

  function optionLabel(row: Category) {
    const parent = rows.find((item) => item.id === row.parentId);
    const name = nameOf(row, locale);
    return parent ? `${nameOf(parent, locale)} / ${name}` : name;
  }

  const parentOptions = useMemo(() => {
    const blocked = new Set<string>();
    if (current) {
      blocked.add(current.id);
      for (const id of descendantIds(current.id, rows)) blocked.add(id);
    }
    const choices = rows.filter((row) => !blocked.has(row.id)).sort(byOrder(locale));
    const selected = rows.find((row) => row.id === facts.parentId);
    if (selected && !choices.some((row) => row.id === selected.id) && selected.id !== current?.id) {
      return [selected, ...choices];
    }
    return choices;
  }, [rows, current, facts.parentId, locale]);

  function setField(field: keyof Translation, value: string) {
    setDraft((state) => ({ ...state, [editLocale]: { ...state[editLocale], [field]: value } }));
  }

  async function save() {
    const translations: { locale: Locale; slug: string; name: string; description: string; seoTitle: string; seoDescription: string }[] = [];
    for (const code of ['ar', 'en'] as const) {
      const item = draft[code];
      const slug = String(item.slug ?? '').trim();
      const name = String(item.name ?? '').trim();
      if ((slug && !name) || (!slug && name)) {
        toast(text(locale, 'أدخل الاسم والمسار معاً لكل لغة.', 'Enter both a name and a slug for each language.'), 'err');
        return;
      }
      if (!slug || !name) continue;
      translations.push({
        locale: code,
        slug,
        name,
        description: String(item.description ?? '').trim(),
        seoTitle: String(item.seoTitle ?? '').trim(),
        seoDescription: String(item.seoDescription ?? '').trim(),
      });
    }
    if (translations.length === 0) {
      toast(text(locale, 'أدخل الاسم والمسار لإحدى اللغتين على الأقل.', 'Enter a name and slug in at least one language.'), 'err');
      return;
    }
    const sortOrder = Math.min(100000, Math.max(0, Number(facts.sortOrder) || 0));
    const parent = { parentId: facts.parentId || null, sortOrder };
    setSaving(true);
    try {
      const saved = current
        ? await staffFetch<Category>(`/admin/categories/${current.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ ...parent, revision: current.revision, translations }),
          })
        : await staffFetch<Category>('/admin/categories', {
            method: 'POST',
            body: JSON.stringify({ ...parent, translations }),
          });
      await reload();
      applyRow(saved, saved.parentId ?? '');
      toast(text(locale, 'تم الحفظ.', 'Saved.'));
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
      const saved = await staffFetch<Category>(`/admin/categories/${current.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ locale: editLocale, revision: current.revision }),
      });
      await reload();
      applyRow(saved, saved.parentId ?? '');
      toast(text(locale, 'تم النشر.', 'Published.'));
    } catch (error) {
      toast(error instanceof StaffApiError ? error.message : error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setSaving(false);
    }
  }

  function renderKids(parentId: string, inheritedQuery: boolean): ReactNode {
    const nodes = kids(parentId, inheritedQuery);
    if (!nodes.length) return null;
    const other = locale === 'ar' ? 'en' : 'ar';
    return (
      <ul className="cat-kids">
        {nodes.map((child) => {
          const childSlug = slugOf(child, locale);
          const childOther = translationOf(child, other)?.name;
          const childProducts = totals.get(child.id) ?? 0;
          const nested = rows.some((item) => item.parentId === child.id)
            ? renderKids(child.id, inheritedQuery || matchesQuery(child, needle))
            : null;
          return (
            <li key={child.id}>
              <div className="cat-row cat-kid">
                <button className="cat-open" type="button" onClick={() => openEditor(child)}>
                  <Thumb slug={childSlug} name={nameOf(child, locale)} />
                  <span className="cat-copy">
                    <strong>{nameOf(child, locale)}</strong>
                    {childOther && childOther !== nameOf(child, locale) ? <em>{childOther}</em> : null}
                    <span className="cat-meta">
                      {childSlug ? <code dir="ltr">{childSlug}</code> : null}
                      <LocaleMarks row={child} />
                      {child.archivedAt ? <span className="pill">{text(locale, 'مؤرشف', 'Archived')}</span> : null}
                    </span>
                  </span>
                </button>
                <div className="cat-actions">
                  <span className="cat-products">{text(locale, `${childProducts} منتج`, `${childProducts} product${childProducts === 1 ? '' : 's'}`)}</span>
                  <button className="icon-btn" type="button" aria-label={text(locale, 'قسم فرعي', 'Add subcategory')} title={text(locale, 'قسم فرعي', 'Add subcategory')} onClick={() => openEditor(null, child.id)}>
                    <Plus className="icon" aria-hidden="true" />
                  </button>
                  {childSlug ? (
                    <a className="icon-btn" href={`/${locale}/products?category=${encodeURIComponent(childSlug)}`} target="_blank" rel="noreferrer" aria-label={text(locale, 'عرض في المتجر', 'View in the shop')}>
                      <ExternalLink className="icon" aria-hidden="true" />
                    </a>
                  ) : null}
                  <button className="icon-btn" type="button" aria-label={text(locale, 'تحرير', 'Edit')} onClick={() => openEditor(child)}>
                    <Pencil className="icon" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {nested}
            </li>
          );
        })}
      </ul>
    );
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: text(locale, `الكل ${rows.length}`, `All ${rows.length}`) },
    { id: 'published', label: text(locale, `منشور ${publishedCount}`, `Published ${publishedCount}`) },
    { id: 'draft', label: text(locale, `مسودة ${rows.length - publishedCount}`, `Draft ${rows.length - publishedCount}`) },
  ];

  return (
    <div className="desk-stack">
      <header className="desk-page-head">
        <div className="desk-page-copy">
          <p className="desk-eyebrow">{text(locale, 'الكتالوج', 'Catalog')}</p>
          <h1>{text(locale, 'التصنيفات', 'Categories')}</h1>
          <p>{text(locale, 'أقسام المتجر. القسم الرئيسي يجمع الأقسام الفرعية الظاهرة في صفحة المنتجات.', 'Shop sections. A top-level section groups the subcategories on the products page.')}</p>
        </div>
        <div className="desk-page-actions">
          <button className="btn btn-ink" type="button" onClick={() => openEditor(null)}>
            <Plus className="icon" aria-hidden="true" />
            {text(locale, 'تصنيف جديد', 'New category')}
          </button>
        </div>
      </header>

      <div className="cat-stats">
        <p className="cat-stat"><span>{text(locale, 'أقسام رئيسية', 'Top-level')}</span><strong>{roots.length}</strong></p>
        <p className="cat-stat"><span>{text(locale, 'أقسام فرعية', 'Subcategories')}</span><strong>{childCount}</strong></p>
        <p className="cat-stat"><span>{text(locale, 'منشور', 'Published')}</span><strong>{publishedCount}</strong></p>
      </div>

      <div className="desk-toolbar">
        <label className="desk-search">
          <Search className="icon" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text(locale, 'بحث بالاسم أو المسار…', 'Search name or slug…')} aria-label={text(locale, 'بحث', 'Search')} />
        </label>
        <div className="cat-filters" role="group" aria-label={text(locale, 'تصفية الحالة', 'Filter by status')}>
          {filters.map((item) => (
            <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <p className="desk-count">{text(locale, `${shown} ظاهر`, `${shown} shown`)}</p>
      </div>

      {loadError ? <p className="notice notice-err" role="status"><AlertCircle className="icon" aria-hidden="true" />{loadError}</p> : null}
      {!loaded ? <p className="desk-dashed">{text(locale, 'جارٍ التحميل…', 'Loading…')}</p> : null}
      {loaded && groups.length === 0 ? <p className="desk-dashed">{text(locale, 'لا توجد تصنيفات مطابقة.', 'No matching categories.')}</p> : null}

      <div className="cat-tree">
        {groups.map(({ root, rootHit, branch }) => {
          const open = needle ? true : expanded[root.id] === true;
          const slug = slugOf(root, locale);
          const other = locale === 'ar' ? 'en' : 'ar';
          const otherName = translationOf(root, other)?.name;
          const products = totals.get(root.id) ?? 0;
          return (
            <article key={root.id} className={rootHit || filter === 'all' ? 'cat-group' : 'cat-group is-context'}>
              <div className="cat-row">
                {branch > 0 ? (
                  <button
                    className={`icon-btn cat-toggle${open ? '' : ' is-collapsed'}`}
                    type="button"
                    aria-expanded={open}
                    aria-label={text(locale, open ? 'طي الفروع' : 'إظهار الفروع', open ? 'Collapse' : 'Expand')}
                    onClick={() => setExpanded((state) => ({ ...state, [root.id]: !state[root.id] }))}
                  >
                    <ChevronDown className="icon" aria-hidden="true" />
                  </button>
                ) : <span className="cat-toggle-gap" aria-hidden="true" />}
                <button className="cat-open" type="button" onClick={() => openEditor(root)}>
                  <Thumb slug={slug} name={nameOf(root, locale)} />
                  <span className="cat-copy">
                    <strong>{nameOf(root, locale)}</strong>
                    {otherName && otherName !== nameOf(root, locale) ? <em>{otherName}</em> : null}
                    <span className="cat-meta">
                      {slug ? <code dir="ltr">{slug}</code> : null}
                      <LocaleMarks row={root} />
                      {root.archivedAt ? <span className="pill">{text(locale, 'مؤرشف', 'Archived')}</span> : null}
                      {branch > 0 ? <span>{text(locale, `${branch} فروع`, `${branch} subcategories`)}</span> : null}
                    </span>
                  </span>
                </button>
                <div className="cat-actions">
                  <span className="cat-products">{text(locale, `${products} منتج`, `${products} product${products === 1 ? '' : 's'}`)}</span>
                  <button className="icon-btn" type="button" aria-label={text(locale, 'قسم فرعي', 'Add subcategory')} title={text(locale, 'قسم فرعي', 'Add subcategory')} onClick={() => openEditor(null, root.id)}>
                    <Plus className="icon" aria-hidden="true" />
                  </button>
                  {slug ? (
                    <a className="icon-btn" href={`/${locale}/products?category=${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer" aria-label={text(locale, 'عرض في المتجر', 'View in the shop')} title={text(locale, 'عرض في المتجر', 'View in the shop')}>
                      <ExternalLink className="icon" aria-hidden="true" />
                    </a>
                  ) : null}
                  <button className="icon-btn" type="button" aria-label={text(locale, 'تحرير', 'Edit')} title={text(locale, 'تحرير', 'Edit')} onClick={() => openEditor(root)}>
                    <Pencil className="icon" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {open ? renderKids(root.id, matchesQuery(root, needle)) : null}
            </article>
          );
        })}
      </div>

      {editing ? (
        <CategoryDialog locale={locale} title={current ? text(locale, `تعديل: ${nameOf(current, locale)}`, `Edit: ${nameOf(current, locale)}`) : text(locale, 'تصنيف جديد', 'New category')} onClose={() => setEditing(false)}>
          <form
            className="desk-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="home-toolbar">
              <div className="home-lang" role="group" aria-label={text(locale, 'لغة التحرير', 'Editing language')}>
                <button type="button" className={editLocale === 'ar' ? 'is-active' : ''} aria-pressed={editLocale === 'ar'} onClick={() => setEditLocale('ar')}>العربية</button>
                <button type="button" className={editLocale === 'en' ? 'is-active' : ''} aria-pressed={editLocale === 'en'} onClick={() => setEditLocale('en')}>English</button>
              </div>
            </div>
            <div className="cat-facts">
              <label>
                {text(locale, 'القسم الأب', 'Parent section')}
                <select value={facts.parentId} onChange={(event) => setFacts((state) => ({ ...state, parentId: event.target.value }))}>
                  <option value="">{text(locale, 'قسم رئيسي', 'Top level')}</option>
                  {parentOptions.map((row) => (
                    <option key={row.id} value={row.id}>{optionLabel(row)}</option>
                  ))}
                </select>
              </label>
              <label>
                {text(locale, 'الترتيب', 'Order')}
                <input type="number" dir="ltr" inputMode="numeric" min={0} max={100000} step={1} value={facts.sortOrder} onChange={(event) => {
                  const next = event.target.value;
                  if (next !== '' && !/^\d{1,6}$/.test(next)) return;
                  setFacts((state) => ({ ...state, sortOrder: next }));
                }} />
              </label>
            </div>
            <fieldset className="locale-fields">
              <legend>{editLocale === 'ar' ? 'العربية' : 'English'}</legend>
              <label>
                {text(locale, 'الاسم', 'Name')}
                <input value={String(draft[editLocale].name ?? '')} onChange={(event) => setField('name', event.target.value)} />
              </label>
              <label>
                {text(locale, 'المسار', 'Slug')}
                <input dir="ltr" value={String(draft[editLocale].slug ?? '')} onChange={(event) => setField('slug', event.target.value)} />
              </label>
              {draft[editLocale].slug?.trim() ? <p className="cat-path" dir="ltr">/products?category={draft[editLocale].slug?.trim()}</p> : null}
              <label>
                {text(locale, 'الوصف', 'Description')}
                <textarea className="cat-short" maxLength={500} value={String(draft[editLocale].description ?? '')} onChange={(event) => setField('description', event.target.value)} />
              </label>
              <details className="cat-seo">
                <summary>{text(locale, 'ظهور البحث', 'Search appearance')}</summary>
                <label>
                  {text(locale, 'عنوان الظهور في البحث', 'Search title')}
                  <input maxLength={70} value={String(draft[editLocale].seoTitle ?? '')} onChange={(event) => setField('seoTitle', event.target.value)} />
                </label>
                <label>
                  {text(locale, 'وصف الظهور في البحث', 'Search description')}
                  <textarea className="cat-short" maxLength={200} value={String(draft[editLocale].seoDescription ?? '')} onChange={(event) => setField('seoDescription', event.target.value)} />
                </label>
              </details>
            </fieldset>
            <div className="home-actions">
              <button className="btn btn-ink" type="submit" disabled={saving}>{text(locale, 'حفظ', 'Save')}</button>
              {current ? (
                <button className="btn btn-outline" type="button" disabled={saving} onClick={() => void publish()}>
                  {text(locale, editLocale === 'ar' ? 'نشر العربية' : 'نشر الإنجليزية', editLocale === 'ar' ? 'Publish Arabic' : 'Publish English')}
                </button>
              ) : null}
            </div>
          </form>
        </CategoryDialog>
      ) : null}
    </div>
  );
}

function CategoryDialog({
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
        aria-labelledby="category-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="category-dialog-title">{title}</h2>
          <button className="icon-btn" type="button" aria-label={text(locale, 'إغلاق', 'Close')} onClick={() => closeRef.current()}>
            <X className="icon" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
