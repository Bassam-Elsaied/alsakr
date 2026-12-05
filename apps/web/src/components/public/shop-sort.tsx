'use client';

const sorts = ['sortOrder', 'newest', 'price_asc', 'price_desc'] as const;

export function ShopSort({
  locale,
  sort,
  q,
  category,
  pageSize,
  cols,
}: {
  locale: 'ar' | 'en';
  sort: (typeof sorts)[number];
  q?: string;
  category?: string;
  pageSize: number;
  cols: number;
}) {
  const ar = locale === 'ar';
  const labels = {
    sortOrder: ar ? 'الترتيب الافتراضي' : 'Default order',
    newest: ar ? 'ترتيب حسب الأحدث' : 'Newest',
    price_asc: ar ? 'الأدنى سعراً للأعلى' : 'Price: low to high',
    price_desc: ar ? 'الأعلى سعراً للأدنى' : 'Price: high to low',
  };
  return (
    <form className="shop-sort" method="get">
      {q ? <input type="hidden" name="q" value={q} /> : null}
      {category ? <input type="hidden" name="category" value={category} /> : null}
      {pageSize !== 12 ? <input type="hidden" name="pageSize" value={String(pageSize)} /> : null}
      {cols !== 4 ? <input type="hidden" name="cols" value={String(cols)} /> : null}
      <label className="sr-only" htmlFor="shop-sort">{ar ? 'ترتيب المنتجات' : 'Sort products'}</label>
      <select
        id="shop-sort"
        name="sort"
        defaultValue={sort}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        {sorts.map((value) => (
          <option key={value} value={value}>{labels[value]}</option>
        ))}
      </select>
    </form>
  );
}
