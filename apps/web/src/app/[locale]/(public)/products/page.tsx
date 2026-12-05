import type { Metadata } from 'next';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '@/components/public/product-card';
import { ShopSort } from '@/components/public/shop-sort';
import { apiGet, type ProductCard as Product } from '@/lib/api';
import { localeMeta } from '@/lib/seo';

const pageSizes = [9, 12, 18, 24] as const;
const columns = [2, 3, 4] as const;
const sorts = ['sortOrder', 'newest', 'price_asc', 'price_desc'] as const;

type Category = {
  id: string;
  parentId?: string | null;
  slug: string;
  name: string;
  productCount?: number;
};

type ShopQuery = {
  q?: string;
  category?: string;
  page?: number;
  pageSize?: number;
  sort?: (typeof sorts)[number];
  cols?: number;
};

function oneOf<T extends string | number>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  const parsed = (typeof fallback === 'number' ? Number(value) : value) as T;
  return allowed.includes(parsed) ? parsed : fallback;
}

function shopHref(locale: string, query: ShopQuery) {
  const search = new URLSearchParams();
  if (query.q) search.set('q', query.q);
  if (query.category) search.set('category', query.category);
  if (query.sort && query.sort !== 'sortOrder') search.set('sort', query.sort);
  if (query.page && query.page > 1) search.set('page', String(query.page));
  if (query.pageSize && query.pageSize !== 12) search.set('pageSize', String(query.pageSize));
  if (query.cols && query.cols !== 4) search.set('cols', String(query.cols));
  const qs = search.toString();
  return `/${locale}/products${qs ? `?${qs}` : ''}`;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  return localeMeta(safeLocale, '/products', safeLocale === 'ar' ? 'المنتجات' : 'Products');
}

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; category?: string; page?: string; pageSize?: string; sort?: string; cols?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const ar = safeLocale === 'ar';
  const q = query.q?.trim() || undefined;
  const category = query.category?.trim() || undefined;
  const pageSize = oneOf(query.pageSize, pageSizes, 12);
  const cols = oneOf(query.cols, columns, 4);
  const sort = oneOf(query.sort, sorts, 'sortOrder');
  const page = Math.max(1, Number(query.page) || 1);
  const catalogSearch = new URLSearchParams({
    locale: safeLocale,
    page: String(page),
    pageSize: String(pageSize),
    sort,
  });
  if (q) catalogSearch.set('q', q);
  if (category) catalogSearch.set('category', category);
  const [catalog, categories, catalogAll] = await Promise.all([
    apiGet<{ items: Product[]; total: number }>(`/public/products?${catalogSearch}`),
    apiGet<Category[]>(`/public/categories?locale=${safeLocale}`),
    apiGet<{ total: number }>(`/public/products?locale=${safeLocale}&page=1&pageSize=1`),
  ]);
  const items = catalog?.items ?? [];
  const total = catalog?.total ?? items.length;
  const allTotal = catalogAll?.total ?? total;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 || (page - 1) * pageSize >= total ? 0 : (page - 1) * pageSize + 1;
  const to = from === 0 ? 0 : Math.min(page * pageSize, total);
  const tree = categories ?? [];
  const roots = tree.filter((item) => !item.parentId);
  const populatedRoots = roots.filter((item) => (item.productCount ?? 0) > 0);
  const shownRoots = populatedRoots.length ? populatedRoots : roots;
  const active = tree.find((item) => item.slug === category);
  const openParentId = active?.parentId ?? active?.id ?? null;
  const state = { q, category, sort, pageSize, cols };
  const pageWindow = (() => {
    const end = Math.min(pages, Math.max(page, 3) + 2);
    const start = Math.max(1, end - 4);
    return Array.from({ length: Math.min(pages, end) - start + 1 }, (_, index) => start + index);
  })();

  return (
    <section className="shop-page">
      <div className="container-page">
        <input id="shop-filters" className="shop-filter-toggle" type="checkbox" />
        <div className="shop-layout">
          <aside className="shop-sidebar" aria-label={ar ? 'تصفية المنتجات' : 'Filter products'}>
            <div className="shop-sidebar-head">
              <p className="shop-widget-title">{ar ? 'الأقسام' : 'Categories'}</p>
              <label className="shop-filter-close" htmlFor="shop-filters">
                <X className="icon icon-sm" aria-hidden="true" />
                {ar ? 'إغلاق' : 'Close'}
              </label>
            </div>
            <form className="shop-search" method="get" role="search">
              {category ? <input type="hidden" name="category" value={category} /> : null}
              {sort !== 'sortOrder' ? <input type="hidden" name="sort" value={sort} /> : null}
              {pageSize !== 12 ? <input type="hidden" name="pageSize" value={String(pageSize)} /> : null}
              {cols !== 4 ? <input type="hidden" name="cols" value={String(cols)} /> : null}
              <label className="sr-only" htmlFor="shop-q">{ar ? 'ابحث بالاسم' : 'Search by name'}</label>
              <input id="shop-q" name="q" type="search" defaultValue={q ?? ''} placeholder={ar ? 'ابحث بالاسم' : 'Search by name'} />
              <button type="submit" aria-label={ar ? 'بحث' : 'Search'}>
                <Search className="icon icon-sm" aria-hidden="true" />
              </button>
            </form>
            <ul className="shop-cats">
              <li>
                <a className={category ? undefined : 'is-active'} href={shopHref(safeLocale, { ...state, category: undefined, page: 1 })}>
                  <span>{ar ? 'كل المنتجات' : 'All products'}</span>
                  <span className="count">{allTotal}</span>
                </a>
              </li>
              {shownRoots.map((root) => {
                const children = tree.filter((item) => item.parentId === root.id && (item.productCount ?? 0) > 0);
                const open = root.id === openParentId;
                return (
                  <li key={root.id}>
                    <a className={category === root.slug ? 'is-active' : undefined} href={shopHref(safeLocale, { ...state, category: root.slug, page: 1 })}>
                      <span>{root.name}</span>
                      <span className="count">{root.productCount ?? 0}</span>
                    </a>
                    {open && children.length ? (
                      <ul className="shop-subcats">
                        {children.map((child) => (
                          <li key={child.id}>
                            <a className={category === child.slug ? 'is-active' : undefined} href={shopHref(safeLocale, { ...state, category: child.slug, page: 1 })}>
                              <span>{child.name}</span>
                              <span className="count">{child.productCount ?? 0}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {category || q ? (
              <a className="shop-reset" href={shopHref(safeLocale, { pageSize, cols })}>{ar ? 'مسح التصفية' : 'Clear filters'}</a>
            ) : null}
          </aside>
          <div className="shop-main">
            <nav className="crumbs" aria-label="Breadcrumb">
              <a href={`/${safeLocale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
              <span aria-hidden="true">/</span>
              <span>{ar ? 'المنتجات' : 'Products'}</span>
            </nav>
            <h1 className="shop-title">{ar ? 'المنتجات' : 'Products'}</h1>
            <div className="shop-tools">
              <p className="shop-count">
                {from === 0
                  ? (ar ? 'لا توجد نتائج' : 'No results')
                  : (ar ? `عرض ${from}–${to} من أصل ${total} نتيجة` : `Showing ${from}–${to} of ${total} results`)}
              </p>
              <label className="shop-filter-open" htmlFor="shop-filters">
                <SlidersHorizontal className="icon icon-sm" aria-hidden="true" />
                {ar ? 'إظهار الفلاتر' : 'Show filters'}
              </label>
              <div className="shop-per-page">
                <span>{ar ? 'عرض' : 'Show'}</span>
                {pageSizes.map((size, index) => (
                  <span key={size} className="shop-per-page-item">
                    {index > 0 ? <span className="shop-per-page-rule" aria-hidden="true" /> : null}
                    <a className={size === pageSize ? 'is-active' : undefined} href={shopHref(safeLocale, { ...state, pageSize: size, page: 1 })}>
                      {size}
                    </a>
                  </span>
                ))}
              </div>
              <div className="shop-views" aria-label={ar ? 'طريقة العرض' : 'Grid density'}>
                {columns.map((value) => (
                  <a
                    key={value}
                    className={value === cols ? 'shop-view is-active' : 'shop-view'}
                    href={shopHref(safeLocale, { ...state, cols: value, page: 1 })}
                    aria-label={ar ? `عرض ${value} أعمدة` : `${value} columns`}
                    aria-current={value === cols ? 'true' : undefined}
                  >
                    <span className={`shop-grid-icon cols-${value}`} aria-hidden="true">
                      {Array.from({ length: value }, (_, index) => <i key={index} />)}
                    </span>
                  </a>
                ))}
              </div>
              <ShopSort locale={safeLocale} sort={sort} q={q} category={category} pageSize={pageSize} cols={cols} />
            </div>
            {q ? <p className="shop-query">{ar ? `نتائج البحث عن «${q}»` : `Results for “${q}”`}</p> : null}
            <div className={`product-grid shop-grid cols-${cols}`}>
              {items.map((product) => <ProductCard key={product.id} locale={safeLocale} product={product} variant="shop" />)}
            </div>
            {items.length === 0 ? (
              <p className="empty-state">{ar ? 'لا توجد نتائج' : 'No results'}</p>
            ) : null}
            {pages > 1 ? (
              <nav className="shop-pages" aria-label={ar ? 'صفحات المنتجات' : 'Product pages'}>
                {page > 1 ? <a href={shopHref(safeLocale, { ...state, page: page - 1 })}>{ar ? 'السابق' : 'Previous'}</a> : null}
                {pageWindow.map((number) => (
                  number === page
                    ? <span key={number} className="is-current" aria-current="page">{number}</span>
                    : <a key={number} href={shopHref(safeLocale, { ...state, page: number })}>{number}</a>
                ))}
                {page < pages ? <a href={shopHref(safeLocale, { ...state, page: page + 1 })}>{ar ? 'التالي' : 'Next'}</a> : null}
              </nav>
            ) : null}
          </div>
        </div>
        <label className="shop-filter-backdrop" htmlFor="shop-filters" aria-hidden="true" />
      </div>
    </section>
  );
}
