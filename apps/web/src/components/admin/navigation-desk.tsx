'use client';

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, ExternalLink, Eye, EyeOff, GripVertical, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { isCategoryHref, navIcon } from '@/components/public/site-nav';
import { staffFetch } from '@/lib/staff-api';
import { toast } from '@/components/admin/toast';

type Locale = 'ar' | 'en';
type Filter = 'all' | 'visible' | 'hidden';

type NavRow = {
  id: string;
  parentId: string | null;
  href: string;
  sortOrder: number;
  enabled: boolean;
  labelAr: string;
  labelEn: string;
};

type Draft = {
  id: string;
  parentId: string;
  href: string;
  sortOrder: string;
  enabled: boolean;
  labelAr: string;
  labelEn: string;
};

type PreviewNode = {
  id: string;
  href: string;
  label: string;
  children: { id: string; href: string; label: string }[];
};

const PAGES: { href: string; ar: string; en: string }[] = [
  { href: '/', ar: 'الرئيسية', en: 'Home' },
  { href: '/products', ar: 'كل المنتجات', en: 'All products' },
  { href: '/about', ar: 'من نحن', en: 'About' },
  { href: '/services', ar: 'الخدمات', en: 'Services' },
  { href: '/projects', ar: 'المشروعات', en: 'Projects' },
  { href: '/previous-work', ar: 'أعمال سابقة', en: 'Previous work' },
  { href: '/gallery', ar: 'المعرض', en: 'Gallery' },
  { href: '/contact', ar: 'اتصل بنا', en: 'Contact' },
  { href: '/privacy', ar: 'الخصوصية', en: 'Privacy' },
];

function text(locale: Locale, ar: string, en: string) {
  return locale === 'ar' ? ar : en;
}

function byOrder(a: NavRow, b: NavRow) {
  return a.sortOrder - b.sortOrder || a.labelEn.localeCompare(b.labelEn) || a.labelAr.localeCompare(b.labelAr);
}

function validPath(value: string) {
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('://') && value.length <= 300;
}

function visitorPath(code: Locale, href: string) {
  if (!validPath(href)) return '';
  const [path = '/', query] = href.split('?');
  const base = `/${code}${path === '/' ? '' : path}`;
  return query ? `${base}?${query}` : base;
}

function payload(item: Pick<NavRow, 'parentId' | 'href' | 'sortOrder' | 'enabled' | 'labelAr' | 'labelEn'>) {
  return {
    parentId: item.parentId,
    href: item.href,
    sortOrder: item.sortOrder,
    enabled: item.enabled,
    labelAr: item.labelAr,
    labelEn: item.labelEn,
  };
}

function message(error: unknown, locale: Locale) {
  const raw = error instanceof Error ? error.message : 'Error';
  if (locale !== 'ar') return raw;
  if (raw.includes('sub-items')) return 'انقل العناصر الفرعية أو احذفها قبل جعل هذا العنصر داخل عنصر آخر.';
  if (raw.includes('top-level')) return 'اختر عنصراً من المستوى الأول كأب.';
  if (raw.includes('cannot contain itself')) return 'لا يمكن وضع العنصر داخل نفسه.';
  if (raw.includes('was not found')) return 'العنصر غير موجود.';
  if (raw === 'Validation failed' || raw === 'path') return 'تحقق من المسار والاسمين. المسار يبدأ بـ / ويبقى ضمن الموقع.';
  return raw;
}

function keepPages(rows: NavRow[]) {
  return rows.filter((row) => {
    if (isCategoryHref(row.href)) return false;
    if (!row.parentId) {
      const children = rows.filter((child) => child.parentId === row.id);
      if (children.length > 0 && children.every((child) => isCategoryHref(child.href))) return false;
    }
    return true;
  });
}

function Mark({ href, label }: { href: string; label: string }) {
  const Icon = navIcon(href, label);
  return <span className="cat-thumb cat-thumb-fallback" aria-hidden="true"><Icon className="icon" /></span>;
}

function NavPreview({
  locale,
  items,
  loaded,
  focusId,
  openId,
  onToggle,
  onFocus,
}: {
  locale: Locale;
  items: NavRow[];
  loaded: boolean;
  focusId: string | null;
  openId: string | null;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
}) {
  const [previewLocale, setPreviewLocale] = useState<Locale>(locale);
  const labelOf = (row: NavRow) => (previewLocale === 'ar' ? row.labelAr : row.labelEn);
  const nodes: PreviewNode[] = items
    .filter((row) => !row.parentId && row.enabled && !isCategoryHref(row.href))
    .sort(byOrder)
    .flatMap((row) => {
      const children = items
        .filter((child) => child.parentId === row.id && child.enabled && !isCategoryHref(child.href))
        .sort(byOrder)
        .map((child) => ({ id: child.id, href: child.href, label: labelOf(child) }));
      const stored = items.filter((child) => child.parentId === row.id);
      if (stored.length > 0 && children.length === 0) return [];
      return [{ id: row.id, href: row.href, label: labelOf(row), children }];
    });
  const openItem = nodes.find((item) => item.id === openId) ?? null;
  const hiddenCount = items.filter((item) => !item.enabled).length;

  function pill(item: PreviewNode) {
    const Icon = navIcon(item.href, item.label);
    const open = openId === item.id;
    const current = focusId === item.id || open;
    return (
      <button
        key={item.id}
        type="button"
        className={`nav-stage-pill${current ? ' is-open' : ''}`}
        aria-expanded={item.children.length ? open : undefined}
        title={text(locale, 'إظهار في القائمة', 'Show in the list')}
        onClick={() => (item.children.length ? onToggle(item.id) : onFocus(item.id))}
      >
        <Icon className="nav-glyph" aria-hidden="true" />
        {item.label}
        {item.children.length ? <ChevronDown className="icon icon-sm nav-stage-caret" aria-hidden="true" /> : null}
      </button>
    );
  }

  return (
    <section className="nav-stage" aria-label={text(locale, 'معاينة الشريط', 'Menu preview')}>
      <div className="nav-stage-head">
        <div>
          <p className="desk-eyebrow">{text(locale, 'المعاينة', 'Preview')}</p>
          <p>{text(locale, 'روابط الصفحات والبحث كما يراهما الزائر. بدّل اللغة، ثم اضغط عنصراً للوصول إليه في القائمة.', 'The page links and search visitors see. Switch the language, then press an item to find it in the list.')}</p>
        </div>
        <div className="home-lang" role="group" aria-label={text(locale, 'لغة المعاينة', 'Preview language')}>
          <button type="button" className={previewLocale === 'ar' ? 'is-active' : ''} aria-pressed={previewLocale === 'ar'} onClick={() => setPreviewLocale('ar')}>العربية</button>
          <button type="button" className={previewLocale === 'en' ? 'is-active' : ''} aria-pressed={previewLocale === 'en'} onClick={() => setPreviewLocale('en')}>English</button>
        </div>
      </div>
      <div className="nav-stage-canvas" dir={previewLocale === 'ar' ? 'rtl' : 'ltr'} lang={previewLocale}>
        {!loaded ? <p className="nav-stage-note">{text(locale, 'جارٍ التحميل…', 'Loading…')}</p> : null}
        {loaded && nodes.length === 0 ? <p className="nav-stage-note">{text(locale, 'أظهر صفحة لتظهر في رأس الموقع.', 'Show a page to place it in the header.')}</p> : null}
        {nodes.length > 0 ? (
          <div className="nav-stage-bar">
            <img className="nav-stage-logo" src="/brand/logo.webp" alt="" />
            <div className="nav-stage-pages">{nodes.map((item) => pill(item))}</div>
            <div className="nav-stage-search" aria-hidden="true">
              <Search className="icon icon-sm" aria-hidden="true" />
              <span>{previewLocale === 'ar' ? 'بحث في المنتجات' : 'Search products'}</span>
            </div>
          </div>
        ) : null}
        {openItem && openItem.children.length > 0 ? (
          <div className="nav-stage-menu">
            <div className="nav-stage-menu-head">
              <button type="button" onClick={() => onFocus(openItem.id)}>{openItem.label}</button>
              {visitorPath(previewLocale, openItem.href) ? (
                <a href={visitorPath(previewLocale, openItem.href)} target="_blank" rel="noreferrer">
                  {previewLocale === 'ar' ? 'فتح الصفحة' : 'Open page'}
                  <ExternalLink className="icon icon-sm" aria-hidden="true" />
                </a>
              ) : null}
            </div>
            <div className="nav-stage-links">
              {openItem.children.map((child) => {
                const Icon = navIcon(child.href, child.label);
                return (
                  <button key={child.id} type="button" className={`nav-stage-child${focusId === child.id ? ' is-current' : ''}`} onClick={() => onFocus(child.id)}>
                    <Icon className="nav-glyph" aria-hidden="true" />
                    {child.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
        {hiddenCount > 0 ? <p className="nav-stage-note">{text(locale, `${hiddenCount} مخفي عن الزوار`, `${hiddenCount} hidden from visitors`)}</p> : null}
      </div>
    </section>
  );
}

function NavDialog({
  locale,
  title,
  draft,
  setDraft,
  items,
  notice,
  pending,
  onClose,
  onSubmit,
}: {
  locale: Locale;
  title: string;
  draft: Draft;
  setDraft: (patch: (state: Draft) => Draft) => void;
  items: NavRow[];
  notice: string;
  pending: boolean;
  onClose: () => void;
  onSubmit: () => void;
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

  const hasChildren = draft.id ? items.some((item) => item.parentId === draft.id) : false;
  const roots = items.filter((item) => !item.parentId && item.id !== draft.id).sort(byOrder);
  const page = PAGES.find((item) => item.href === draft.href.trim());
  const preview = visitorPath(locale, draft.href.trim());

  function applyDestination(value: string) {
    const next = PAGES.find((item) => item.href === value);
    if (!next) return;
    setDraft((state) => ({
      ...state,
      href: next.href,
      labelAr: state.labelAr.trim() ? state.labelAr : next.ar,
      labelEn: state.labelEn.trim() ? state.labelEn : next.en,
    }));
  }

  return (
    <div className="inbox-modal" onClick={() => closeRef.current()}>
      <div
        className="inbox-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nav-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="nav-dialog-title">{title}</h2>
          <button className="icon-btn" type="button" aria-label={text(locale, 'إغلاق', 'Close')} onClick={() => closeRef.current()}>
            <X className="icon" aria-hidden="true" />
          </button>
        </header>
        <form
          className="desk-dialog-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {notice ? <p className="notice notice-err" role="alert"><AlertCircle className="icon" aria-hidden="true" />{notice}</p> : null}
          <div className="nav-labels">
            <label>
              {text(locale, 'الاسم بالعربية', 'Arabic label')}
              <input dir="rtl" lang="ar" required maxLength={80} autoComplete="off" value={draft.labelAr} onChange={(event) => setDraft((state) => ({ ...state, labelAr: event.target.value }))} />
            </label>
            <label>
              {text(locale, 'الاسم بالإنجليزية', 'English label')}
              <input dir="ltr" lang="en" required maxLength={80} autoComplete="off" value={draft.labelEn} onChange={(event) => setDraft((state) => ({ ...state, labelEn: event.target.value }))} />
            </label>
          </div>
          <div className="cat-facts">
            <label>
              {text(locale, 'الوجهة', 'Destination')}
              <select value={page?.href ?? ''} onChange={(event) => applyDestination(event.target.value)}>
                {page ? null : <option value="">{text(locale, 'مسار مخصص', 'Custom path')}</option>}
                {PAGES.map((item) => <option key={item.href} value={item.href}>{text(locale, item.ar, item.en)}</option>)}
              </select>
            </label>
            <label>
              {text(locale, 'الترتيب', 'Order')}
              <input type="number" dir="ltr" inputMode="numeric" min={0} max={1000} step={1} value={draft.sortOrder} onChange={(event) => {
                const next = event.target.value;
                if (next !== '' && !/^\d{1,4}$/.test(next)) return;
                setDraft((state) => ({ ...state, sortOrder: next }));
              }} />
            </label>
          </div>
          <label>
            {text(locale, 'المسار', 'Path')}
            <input dir="ltr" required maxLength={300} autoComplete="off" placeholder="/about" value={draft.href} onChange={(event) => setDraft((state) => ({ ...state, href: event.target.value }))} />
          </label>
          {preview ? <p className="cat-path" dir="ltr">{preview}</p> : null}
          <label>
            {text(locale, 'داخل', 'Inside')}
            <select value={hasChildren ? '' : draft.parentId} disabled={hasChildren} onChange={(event) => setDraft((state) => ({ ...state, parentId: event.target.value }))}>
              <option value="">{text(locale, 'المستوى الأول', 'Top level')}</option>
              {roots.map((item) => <option key={item.id} value={item.id}>{locale === 'ar' ? item.labelAr : item.labelEn}</option>)}
            </select>
          </label>
          {hasChildren ? <p className="nav-hint">{text(locale, 'انقل العناصر الفرعية أو احذفها قبل جعل هذا العنصر داخل عنصر آخر.', 'Move or delete sub-items before placing this item inside another.')}</p> : null}
          <label className="nav-check">
            <input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((state) => ({ ...state, enabled: event.target.checked }))} />
            {text(locale, 'ظاهر في الموقع', 'Visible on the site')}
          </label>
          <div className="home-actions">
            <button className="btn btn-ink" type="submit" disabled={pending}>{pending ? text(locale, 'جارٍ الحفظ…', 'Saving…') : text(locale, 'حفظ', 'Save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function NavigationDesk({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<NavRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>({ id: '', parentId: '', href: '', sortOrder: '0', enabled: true, labelAr: '', labelEn: '' });
  const [dialogNotice, setDialogNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    staffFetch<NavRow[]>('/admin/navigation')
      .then((rows) => {
        if (active) setItems(keepPages(Array.isArray(rows) ? rows : []));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(message(error, locale));
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (!focusTick || !focusId) return;
    document.querySelector<HTMLElement>(`[data-nav-id="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [focusTick, focusId]);

  const needle = query.trim();
  const roots = items.filter((item) => !item.parentId || !items.some((parent) => parent.id === item.parentId)).sort(byOrder);
  const childCount = items.length - roots.length;
  const visibleCount = items.filter((item) => item.enabled).length;
  const hiddenCount = items.length - visibleCount;

  function matchesQuery(row: NavRow) {
    if (!needle) return true;
    return `${row.labelAr} ${row.labelEn} ${row.href}`.toLowerCase().includes(needle.toLowerCase());
  }

  function matchesFilter(row: NavRow) {
    if (filter === 'visible') return row.enabled;
    if (filter === 'hidden') return !row.enabled;
    return true;
  }

  function lineage(row: NavRow, guard = new Set<string>()): boolean {
    if (guard.has(row.id)) return false;
    const next = new Set(guard);
    next.add(row.id);
    if (matchesQuery(row) && matchesFilter(row)) return true;
    return items.some((item) => item.parentId === row.id && lineage(item, next));
  }

  function kids(parentId: string, inheritedQuery: boolean) {
    return items.filter((item) => item.parentId === parentId).sort(byOrder).filter((child) => {
      const self = matchesFilter(child) && (!needle || inheritedQuery || matchesQuery(child));
      return self || lineage(child);
    });
  }

  const groups = roots.filter((root) => lineage(root));

  function countShown(nodes: NavRow[], inheritedQuery: boolean): number {
    return nodes.reduce((sum, node) => sum + 1 + countShown(kids(node.id, inheritedQuery || matchesQuery(node)), inheritedQuery || matchesQuery(node)), 0);
  }

  const shown = countShown(groups, false);
  const parents = roots.filter((root) => items.some((item) => item.parentId === root.id));
  const forcedOpen = Boolean(needle) || filter !== 'all';
  const allExpanded = parents.length > 0 && parents.every((root) => expanded[root.id]);

  function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    void task().finally(() => {
      lock.current = false;
      setPending(false);
    });
  }

  function siblingsOf(row: NavRow) {
    return items.filter((item) => item.parentId === row.parentId).sort(byOrder);
  }

  function nextOrder(parentId: string) {
    const siblings = items.filter((item) => (item.parentId ?? '') === parentId);
    const max = siblings.reduce((highest, item) => Math.max(highest, item.sortOrder), 0);
    return Math.min(1000, siblings.length ? max + 10 : 0);
  }

  async function reload() {
    setItems(keepPages(await staffFetch<NavRow[]>('/admin/navigation')));
  }

  function commitOrder(ordered: NavRow[]) {
    const previous = items;
    const nextOrders = ordered.map((item, index) => ({ ...item, sortOrder: Math.min(1000, index * 10) }));
    run(async () => {
      setItems((current) => current.map((item) => nextOrders.find((row) => row.id === item.id) ?? item));
      try {
        const saved = await Promise.all(nextOrders.map((item) => staffFetch<NavRow>(`/admin/navigation/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload(item)),
        })));
        const byId = new Map(saved.map((item) => [item.id, item]));
        setItems((current) => current.map((item) => byId.get(item.id) ?? item));
      } catch (error) {
        setItems(previous);
        toast(message(error, locale), 'err');
      }
    });
  }

  function move(row: NavRow, direction: -1 | 1) {
    const siblings = siblingsOf(row);
    const index = siblings.findIndex((item) => item.id === row.id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= siblings.length) return;
    const next = [...siblings];
    const [picked] = next.splice(index, 1);
    if (!picked) return;
    next.splice(nextIndex, 0, picked);
    commitOrder(next);
  }

  function onDragStart(event: DragEvent<HTMLElement>, row: NavRow) {
    if (pending) {
      event.preventDefault();
      return;
    }
    dragRef.current = row.id;
    setDragId(row.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', row.id);
    const handle = event.currentTarget.closest('[data-nav-id]');
    if (handle instanceof HTMLElement) event.dataTransfer.setDragImage(handle, 24, 24);
  }

  function onDragOver(event: DragEvent<HTMLElement>, row: NavRow) {
    const sourceId = dragRef.current;
    if (!sourceId || sourceId === row.id) return;
    const source = items.find((item) => item.id === sourceId);
    if (!source || source.parentId !== row.parentId) {
      if (overId) setOverId(null);
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (overId !== row.id) setOverId(row.id);
  }

  function onDrop(event: DragEvent<HTMLElement>, row: NavRow) {
    event.preventDefault();
    const sourceId = dragRef.current;
    dragRef.current = null;
    setDragId(null);
    setOverId(null);
    if (!sourceId || sourceId === row.id) return;
    const source = items.find((item) => item.id === sourceId);
    if (!source || source.parentId !== row.parentId) return;
    const siblings = siblingsOf(source);
    const from = siblings.findIndex((item) => item.id === source.id);
    const to = siblings.findIndex((item) => item.id === row.id);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...siblings];
    const [picked] = next.splice(from, 1);
    if (!picked) return;
    next.splice(to, 0, picked);
    commitOrder(next);
  }

  function onDragEnd() {
    dragRef.current = null;
    setDragId(null);
    setOverId(null);
  }

  function setEnabled(row: NavRow, enabled: boolean) {
    run(async () => {
      setItems((current) => current.map((item) => item.id === row.id ? { ...item, enabled } : item));
      try {
        const saved = await staffFetch<NavRow>(`/admin/navigation/${row.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload({ ...row, enabled })),
        });
        setItems((current) => current.map((item) => item.id === saved.id ? saved : item));
      } catch (error) {
        setItems((current) => current.map((item) => item.id === row.id ? row : item));
        toast(message(error, locale), 'err');
      }
    });
  }

  function remove(row: NavRow) {
    const childCount = items.filter((item) => item.parentId === row.id).length;
    const question = childCount
      ? text(locale, 'حذف هذا العنصر وعناصره الفرعية؟', 'Delete this item and its sub-items?')
      : text(locale, 'حذف هذا العنصر؟', 'Delete this item?');
    if (!window.confirm(question)) return;
    run(async () => {
      try {
        await staffFetch(`/admin/navigation/${row.id}`, { method: 'DELETE' });
        if (draft.id === row.id) setEditing(false);
        if (focusId === row.id || previewId === row.id) {
          setFocusId(null);
          setPreviewId(null);
        }
        toast(text(locale, 'تم الحذف.', 'Deleted.'));
        try {
          await reload();
        } catch (error) {
          toast(message(error, locale), 'err');
        }
      } catch (error) {
        toast(message(error, locale), 'err');
      }
    });
  }

  function openEditor(row: NavRow | null, parentId = '') {
    setDialogNotice('');
    setDraft(row ? {
      id: row.id,
      parentId: row.parentId ?? '',
      href: row.href,
      sortOrder: String(row.sortOrder),
      enabled: row.enabled,
      labelAr: row.labelAr,
      labelEn: row.labelEn,
    } : {
      id: '',
      parentId,
      href: '',
      sortOrder: String(nextOrder(parentId)),
      enabled: true,
      labelAr: '',
      labelEn: '',
    });
    if (parentId) setExpanded((state) => ({ ...state, [parentId]: true }));
    if (row) setFocusId(row.id);
    setEditing(true);
  }

  function save() {
    const href = draft.href.trim();
    const labelAr = draft.labelAr.trim();
    const labelEn = draft.labelEn.trim();
    if (!labelAr || !labelEn) {
      setDialogNotice(text(locale, 'أدخل الاسم بالعربية والإنجليزية.', 'Enter the Arabic and English labels.'));
      return;
    }
    if (!validPath(href) || isCategoryHref(href)) {
      setDialogNotice(text(locale, 'المسار يبدأ بـ / ويبقى صفحة في الموقع، مثل /about أو /products.', 'The path starts with / and stays a page on this site, such as /about or /products.'));
      return;
    }
    const parsed = Number(draft.sortOrder);
    const sortOrder = Math.min(1000, Math.max(0, Number.isFinite(parsed) ? Math.trunc(parsed) : 0));
    const nested = draft.id ? items.some((item) => item.parentId === draft.id) : false;
    const body = {
      parentId: nested ? null : (draft.parentId || null),
      href,
      sortOrder,
      enabled: draft.enabled,
      labelAr,
      labelEn,
    };
    setDialogNotice('');
    run(async () => {
      try {
        await staffFetch(draft.id ? `/admin/navigation/${draft.id}` : '/admin/navigation', {
          method: draft.id ? 'PATCH' : 'POST',
          body: JSON.stringify(body),
        });
      } catch (error) {
        setDialogNotice(message(error, locale));
        return;
      }
      setEditing(false);
      toast(text(locale, 'تم حفظ عنصر القائمة.', 'Menu item saved.'));
      try {
        await reload();
      } catch (error) {
        toast(message(error, locale), 'err');
      }
    });
  }

  function reveal(id: string, menu: string | null) {
    const row = items.find((item) => item.id === id);
    if (!row) return;
    const rootId = row.parentId && items.some((item) => item.id === row.parentId) ? row.parentId : row.id;
    setQuery('');
    setFilter('all');
    setExpanded((state) => ({ ...state, [rootId]: true }));
    setFocusId(id);
    setPreviewId(menu);
    setFocusTick((tick) => tick + 1);
  }

  function dialogTitle() {
    if (draft.id) {
      const name = locale === 'ar' ? draft.labelAr || draft.labelEn : draft.labelEn || draft.labelAr;
      return text(locale, `تعديل: ${name}`, `Edit: ${name}`);
    }
    const parent = items.find((item) => item.id === draft.parentId);
    if (!parent) return text(locale, 'عنصر جديد', 'New item');
    const name = locale === 'ar' ? parent.labelAr : parent.labelEn;
    return text(locale, `عنصر داخل ${name}`, `Item inside ${name}`);
  }

  function renderRow(row: NavRow, isRoot: boolean) {
    const siblings = siblingsOf(row);
    const index = siblings.findIndex((item) => item.id === row.id);
    const primary = locale === 'ar' ? row.labelAr : row.labelEn;
    const secondary = locale === 'ar' ? row.labelEn : row.labelAr;
    const branch = items.filter((item) => item.parentId === row.id).length;
    const site = visitorPath(locale, row.href);
    const classes = [
      'cat-row',
      'nav-row',
      isRoot ? '' : 'cat-kid',
      row.enabled ? '' : 'is-hidden',
      focusId === row.id ? 'is-current' : '',
      dragId === row.id ? 'is-dragging' : '',
      overId === row.id ? 'is-drop' : '',
    ].filter(Boolean).join(' ');
    return (
      <div
        className={classes}
        data-nav-id={row.id}
        onDragOver={(event) => onDragOver(event, row)}
        onDrop={(event) => onDrop(event, row)}
      >
        <button
          className="icon-btn nav-grip"
          type="button"
          draggable={!pending}
          aria-label={text(locale, 'سحب لإعادة الترتيب', 'Drag to reorder')}
          title={text(locale, 'سحب لإعادة الترتيب', 'Drag to reorder')}
          onDragStart={(event) => onDragStart(event, row)}
          onDragEnd={onDragEnd}
        >
          <GripVertical className="icon" aria-hidden="true" />
        </button>
        {isRoot && branch > 0 ? (
          <button
            className={`icon-btn cat-toggle${(forcedOpen || expanded[row.id]) ? '' : ' is-collapsed'}`}
            type="button"
            aria-expanded={forcedOpen || expanded[row.id] === true}
            aria-label={text(locale, (forcedOpen || expanded[row.id]) ? 'طي الفروع' : 'إظهار الفروع', (forcedOpen || expanded[row.id]) ? 'Collapse' : 'Expand')}
            onClick={() => setExpanded((state) => ({ ...state, [row.id]: !state[row.id] }))}
          >
            <ChevronDown className="icon" aria-hidden="true" />
          </button>
        ) : isRoot ? <span className="cat-toggle-gap" aria-hidden="true" /> : null}
        <button className="cat-open" type="button" aria-label={text(locale, `تعديل ${primary}`, `Edit ${primary}`)} onClick={() => openEditor(row)}>
          <Mark href={row.href} label={primary} />
          <span className="cat-copy">
            <strong>{primary}</strong>
            {secondary && secondary !== primary ? <em>{secondary}</em> : null}
            <span className="cat-meta">
              <code dir="ltr">{row.href}</code>
              <span className={row.enabled ? 'pill pill-ok' : 'pill pill-warn'}>{row.enabled ? text(locale, 'ظاهر', 'Visible') : text(locale, 'مخفي', 'Hidden')}</span>
              {branch > 0 ? <span>{text(locale, `${branch} فروع`, `${branch} sub-items`)}</span> : null}
            </span>
          </span>
        </button>
        <div className="cat-actions">
          <button
            className="icon-btn"
            type="button"
            disabled={pending}
            aria-label={row.enabled ? text(locale, 'إخفاء عن الموقع', 'Hide from the site') : text(locale, 'إظهار في الموقع', 'Show on the site')}
            title={row.enabled ? text(locale, 'إخفاء عن الموقع', 'Hide from the site') : text(locale, 'إظهار في الموقع', 'Show on the site')}
            onClick={() => setEnabled(row, !row.enabled)}
          >
            {row.enabled ? <Eye className="icon" aria-hidden="true" /> : <EyeOff className="icon" aria-hidden="true" />}
          </button>
          {!row.parentId ? (
            <button className="icon-btn" type="button" aria-label={text(locale, 'عنصر فرعي', 'Add sub-item')} title={text(locale, 'عنصر فرعي', 'Add sub-item')} onClick={() => openEditor(null, row.id)}>
              <Plus className="icon" aria-hidden="true" />
            </button>
          ) : null}
          <button className="icon-btn" type="button" aria-label={text(locale, 'أعلى', 'Up')} title={text(locale, 'أعلى', 'Up')} disabled={pending || index <= 0} onClick={() => move(row, -1)}>
            <ChevronUp className="icon" aria-hidden="true" />
          </button>
          <button className="icon-btn" type="button" aria-label={text(locale, 'أسفل', 'Down')} title={text(locale, 'أسفل', 'Down')} disabled={pending || index < 0 || index >= siblings.length - 1} onClick={() => move(row, 1)}>
            <ChevronDown className="icon" aria-hidden="true" />
          </button>
          {site ? (
            <a className="icon-btn" href={site} target="_blank" rel="noreferrer" aria-label={text(locale, 'فتح في الموقع', 'Open on the site')} title={text(locale, 'فتح في الموقع', 'Open on the site')}>
              <ExternalLink className="icon" aria-hidden="true" />
            </a>
          ) : null}
          <button className="icon-btn" type="button" aria-label={text(locale, 'تعديل', 'Edit')} title={text(locale, 'تعديل', 'Edit')} onClick={() => openEditor(row)}>
            <Pencil className="icon" aria-hidden="true" />
          </button>
          <button className="icon-btn" type="button" disabled={pending} aria-label={text(locale, 'حذف', 'Delete')} title={text(locale, 'حذف', 'Delete')} onClick={() => remove(row)}>
            <Trash2 className="icon" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  function renderKids(parentId: string, inheritedQuery: boolean, depth = 0): ReactNode {
    if (depth > 4) return null;
    const nodes = kids(parentId, inheritedQuery);
    if (!nodes.length) return null;
    return (
      <ul className="cat-kids">
        {nodes.map((child) => (
          <li key={child.id}>
            {renderRow(child, false)}
            {renderKids(child.id, inheritedQuery || matchesQuery(child), depth + 1)}
          </li>
        ))}
      </ul>
    );
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: text(locale, `الكل ${items.length}`, `All ${items.length}`) },
    { id: 'visible', label: text(locale, `ظاهر ${visibleCount}`, `Visible ${visibleCount}`) },
    { id: 'hidden', label: text(locale, `مخفي ${hiddenCount}`, `Hidden ${hiddenCount}`) },
  ];

  return (
    <div className="desk-stack">
      <header className="desk-page-head">
        <div className="desk-page-copy">
          <p className="desk-eyebrow">{text(locale, 'المحتوى', 'Content')}</p>
          <h1>{text(locale, 'شريط التنقل', 'Navigation')}</h1>
          <p>{text(locale, 'روابط الصفحات في رأس الموقع، بجانب البحث. اسحب الصف لتغيير ترتيبه داخل مستواه.', 'Page links in the header, beside search. Drag a row to reorder it among its level.')}</p>
        </div>
        <div className="desk-page-actions">
          <a className="btn btn-outline" href={`/${locale}`} target="_blank" rel="noreferrer">
            <ExternalLink className="icon" aria-hidden="true" />
            {text(locale, 'عرض الموقع', 'View site')}
          </a>
          <button className="btn btn-ink" type="button" onClick={() => openEditor(null)}>
            <Plus className="icon" aria-hidden="true" />
            {text(locale, 'عنصر جديد', 'New item')}
          </button>
        </div>
      </header>

      <NavPreview
        locale={locale}
        items={items}
        loaded={loaded}
        focusId={focusId}
        openId={previewId}
        onToggle={(id) => reveal(id, previewId === id ? null : id)}
        onFocus={(id) => {
          const row = items.find((item) => item.id === id);
          if (!row) return;
          const menu = row.parentId ?? (items.some((child) => child.parentId === id) ? id : null);
          reveal(id, menu);
        }}
      />

      <div className="cat-stats nav-stats">
        <p className="cat-stat"><span>{text(locale, 'المستوى الأول', 'Top level')}</span><strong>{roots.length}</strong></p>
        <p className="cat-stat"><span>{text(locale, 'عناصر فرعية', 'Sub-items')}</span><strong>{childCount}</strong></p>
        <p className="cat-stat"><span>{text(locale, 'ظاهر', 'Visible')}</span><strong>{visibleCount}</strong></p>
        <p className="cat-stat"><span>{text(locale, 'مخفي', 'Hidden')}</span><strong>{hiddenCount}</strong></p>
      </div>

      <div className="desk-toolbar">
        <label className="desk-search">
          <Search className="icon" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text(locale, 'بحث بالاسم أو المسار…', 'Search name or path…')} aria-label={text(locale, 'بحث', 'Search')} />
        </label>
        <div className="cat-filters" role="group" aria-label={text(locale, 'تصفية الظهور', 'Filter by visibility')}>
          {filters.map((item) => (
            <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {parents.length > 0 && !forcedOpen ? (
          <button className="btn btn-outline" type="button" onClick={() => setExpanded(allExpanded ? {} : Object.fromEntries(parents.map((root) => [root.id, true])))}>
            {allExpanded ? text(locale, 'طي الكل', 'Collapse all') : text(locale, 'فتح الكل', 'Expand all')}
          </button>
        ) : null}
        <p className="desk-count">{text(locale, `${shown} نتيجة`, `${shown} shown`)}</p>
      </div>

      {loadError ? <p className="notice notice-err" role="alert"><AlertCircle className="icon" aria-hidden="true" />{loadError}</p> : null}
      {!loaded ? <p className="desk-dashed">{text(locale, 'جارٍ التحميل…', 'Loading…')}</p> : null}
      {loaded && !loadError && items.length === 0 ? <p className="desk-dashed">{text(locale, 'لا توجد عناصر. أضف عنصراً ليظهر في الشريط.', 'No items yet. Add one to show it in the bar.')}</p> : null}
      {loaded && items.length > 0 && groups.length === 0 ? <p className="desk-dashed">{text(locale, 'لا توجد عناصر مطابقة.', 'No matching items.')}</p> : null}

      <div className="cat-tree" aria-busy={pending}>
        {groups.map((root) => {
          const open = forcedOpen || expanded[root.id] === true;
          const rootHit = matchesQuery(root) && matchesFilter(root);
          return (
            <article key={root.id} className={rootHit ? 'cat-group' : 'cat-group is-context'}>
              {renderRow(root, true)}
              {open ? renderKids(root.id, matchesQuery(root)) : null}
            </article>
          );
        })}
      </div>

      {editing ? (
        <NavDialog
          locale={locale}
          title={dialogTitle()}
          draft={draft}
          setDraft={(patch) => setDraft((state) => patch(state))}
          items={items}
          notice={dialogNotice}
          pending={pending}
          onClose={() => setEditing(false)}
          onSubmit={save}
        />
      ) : null}
    </div>
  );
}
