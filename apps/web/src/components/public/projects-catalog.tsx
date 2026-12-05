'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { placeLabel } from './places';
import { ProjectTile, type ProjectListItem } from './project-tile';

export type { ProjectListItem };

type CatalogKind = 'projects' | 'previous-work';

const copy = {
  projects: {
    ar: {
      home: 'الرئيسية',
      crumb: 'مسار الصفحة',
      kicker: 'أعمالنا',
      title: 'المشروعات',
      lead: 'شبكات وكابلات وحماية واتصالات. اختر مشروعًا واطّلع على تفاصيله.',
      ask: 'ابدأ مشروعًا',
      other: 'أعمال سابقة',
      index: 'فهرس المشروعات',
      facts: 'ملخص المشروعات',
      count: 'مشروع',
      years: 'السنوات',
      places: 'مواقع',
      filters: 'تصفية المشروعات',
      year: 'السنة',
      place: 'الموقع',
      all: 'الكل',
      clear: 'مسح التصفية',
      showing: (shown: number, total: number) => `عرض ${shown} من ${total}`,
      item: 'مشروع',
      more: 'عرض المشروع',
      empty: 'لا يوجد محتوى منشور بعد.',
      noMatch: 'لا توجد مشروعات مطابقة.',
      closeTitle: 'لديك موقع يحتاج إلى تنفيذ؟',
      closeBody: 'صف الاحتياج، ونعود إليك بنطاق العمل المناسب.',
      closeCta: 'تواصل معنا',
    },
    en: {
      home: 'Home',
      crumb: 'Breadcrumb',
      kicker: 'Our work',
      title: 'Projects',
      lead: 'Networks, cabling, security, and telephony. Open a project to see the details.',
      ask: 'Start a project',
      other: 'Previous work',
      index: 'Project index',
      facts: 'Project summary',
      count: 'Projects',
      years: 'Years',
      places: 'Places',
      filters: 'Filter projects',
      year: 'Year',
      place: 'Place',
      all: 'All',
      clear: 'Clear filters',
      showing: (shown: number, total: number) => `Showing ${shown} of ${total}`,
      item: 'Project',
      more: 'View project',
      empty: 'Nothing has been published yet.',
      noMatch: 'No matching projects.',
      closeTitle: 'Have a site that needs this work?',
      closeBody: 'Describe the need, and we will come back with the right scope.',
      closeCta: 'Contact us',
    },
  },
  'previous-work': {
    ar: {
      home: 'الرئيسية',
      crumb: 'مسار الصفحة',
      kicker: 'أعمال منفذة',
      title: 'أعمال سابقة',
      lead: 'تمديد كابلات، تغطية لاسلكية، سويتشات، حماية، واتصالات. اختر عملًا واطّلع على نطاقه.',
      ask: 'اطلب عملًا مشابهًا',
      other: 'المشروعات',
      index: 'فهرس الأعمال',
      facts: 'ملخص الأعمال',
      count: 'عمل',
      years: 'السنوات',
      places: 'مواقع',
      filters: 'تصفية الأعمال',
      year: 'السنة',
      place: 'الموقع',
      all: 'الكل',
      clear: 'مسح التصفية',
      showing: (shown: number, total: number) => `عرض ${shown} من ${total}`,
      item: 'عمل سابق',
      more: 'عرض العمل',
      empty: 'لا يوجد محتوى منشور بعد.',
      noMatch: 'لا توجد أعمال مطابقة.',
      closeTitle: 'تحتاج عملًا مشابهًا؟',
      closeBody: 'صف الموقع، ونعود إليك بنطاق قريب من هذه الأعمال.',
      closeCta: 'تواصل معنا',
    },
    en: {
      home: 'Home',
      crumb: 'Breadcrumb',
      kicker: 'Completed work',
      title: 'Previous work',
      lead: 'Cabling, wireless coverage, switching, security, and voice. Open a job to see its scope.',
      ask: 'Request similar work',
      other: 'Projects',
      index: 'Work index',
      facts: 'Work summary',
      count: 'Jobs',
      years: 'Years',
      places: 'Places',
      filters: 'Filter work',
      year: 'Year',
      place: 'Place',
      all: 'All',
      clear: 'Clear filters',
      showing: (shown: number, total: number) => `Showing ${shown} of ${total}`,
      item: 'Previous work',
      more: 'View work',
      empty: 'Nothing has been published yet.',
      noMatch: 'No matching work.',
      closeTitle: 'Need similar work?',
      closeBody: 'Describe the site, and we will come back with a scope close to these jobs.',
      closeCta: 'Contact us',
    },
  },
} as const;

function yearSpan(years: number[]) {
  if (!years.length) return '';
  const newest = years[0];
  const oldest = years[years.length - 1];
  return oldest === newest ? String(newest) : `${oldest}–${newest}`;
}

export function ProjectsCatalog({
  locale,
  kind = 'projects',
  items,
}: {
  locale: 'ar' | 'en';
  kind?: CatalogKind;
  items: ProjectListItem[];
}) {
  const text = copy[kind][locale];
  const base = kind === 'previous-work' ? 'previous-work' : 'projects';
  const other = kind === 'previous-work' ? 'projects' : 'previous-work';
  const contain = kind === 'previous-work';
  const Forward = locale === 'ar' ? ArrowLeft : ArrowRight;
  const [year, setYear] = useState<number | 'all'>('all');
  const [place, setPlace] = useState<string | 'all'>('all');
  const pending = useRef<string | null>(null);
  const years = [...new Set(items.flatMap((item) => (typeof item.year === 'number' ? [item.year] : [])))].sort((a, b) => b - a);
  const places = [...new Set(items.flatMap((item) => {
    const value = item.location?.trim();
    return value ? [value] : [];
  }))].sort((a, b) => placeLabel(a, locale).localeCompare(placeLabel(b, locale), locale));
  const filtering = year !== 'all' || place !== 'all';
  const visible = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => (year === 'all' || item.year === year) && (place === 'all' || item.location?.trim() === place));
  const showIndex = items.length > 1 && items.length <= 8;
  const showFacts = items.length > 8;

  useEffect(() => {
    const id = pending.current;
    if (!id) return;
    pending.current = null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`${base}-${id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [base, year, place]);

  function jump(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (!filtering) return;
    event.preventDefault();
    pending.current = id;
    setYear('all');
    setPlace('all');
  }

  return (
    <article className="projects-page">
      <header className="projects-hero">
        <div className={`container-page projects-hero-grid${showIndex || showFacts ? ' has-aside' : ''}`}>
          <div>
            <nav className="about-crumbs" aria-label={text.crumb}>
              <a href={`/${locale}`}>{text.home}</a>
              <span />
              <strong>{text.title}</strong>
            </nav>
            <p className="about-kicker">
              <span />
              {text.kicker}
            </p>
            <h1>{text.title}</h1>
            <p className="projects-lead">{text.lead}</p>
            <div className="projects-actions">
              <a className="btn btn-gold" href={`/${locale}/contact`}>
                {text.ask}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
              <a className="btn btn-outline" href={`/${locale}/${other}`}>
                {text.other}
              </a>
            </div>
          </div>
          {showIndex ? (
            <nav className="projects-index" aria-label={text.index}>
              <p>{text.index}</p>
              <ol>
                {items.map((item, index) => (
                  <li key={item.id}>
                    <a href={`#${base}-${item.id}`} onClick={(event) => jump(event, item.id)}>
                      <bdi dir="ltr">{String(index + 1).padStart(2, '0')}</bdi>
                      <span>{item.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          {showFacts ? (
            <dl className="projects-facts" aria-label={text.facts}>
              <div>
                <dt>{text.count}</dt>
                <dd><bdi dir="ltr">{items.length}</bdi></dd>
              </div>
              {years.length ? (
                <div>
                  <dt>{text.years}</dt>
                  <dd><bdi dir="ltr">{yearSpan(years)}</bdi></dd>
                </div>
              ) : null}
              {places.length ? (
                <div>
                  <dt>{text.places}</dt>
                  <dd><bdi dir="ltr">{places.length}</bdi></dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </header>

      <section className="projects-catalog" aria-label={text.title}>
        <div className="container-page">
          {years.length > 1 || places.length > 1 ? (
            <div className="projects-filters" aria-label={text.filters}>
              {years.length > 1 ? (
                <div className="projects-filter" role="group" aria-label={text.year}>
                  <span>{text.year}</span>
                  <button type="button" className={year === 'all' ? 'is-active' : undefined} aria-pressed={year === 'all'} onClick={() => setYear('all')}>{text.all}</button>
                  {years.map((value) => (
                    <button key={value} type="button" className={year === value ? 'is-active' : undefined} aria-pressed={year === value} onClick={() => setYear(value)}>
                      <bdi dir="ltr">{value}</bdi>
                    </button>
                  ))}
                </div>
              ) : null}
              {places.length > 1 ? (
                <div className="projects-filter" role="group" aria-label={text.place}>
                  <span>{text.place}</span>
                  <button type="button" className={place === 'all' ? 'is-active' : undefined} aria-pressed={place === 'all'} onClick={() => setPlace('all')}>{text.all}</button>
                  {places.map((value) => (
                    <button key={value} type="button" className={place === value ? 'is-active' : undefined} aria-pressed={place === value} onClick={() => setPlace(value)}>
                      {placeLabel(value, locale)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {filtering ? (
            <p className="projects-result">
              <span>{text.showing(visible.length, items.length)}</span>
              <button type="button" onClick={() => { setYear('all'); setPlace('all'); }}>{text.clear}</button>
            </p>
          ) : null}
          {items.length === 0 ? <p className="empty-state">{text.empty}</p> : null}
          {items.length > 0 && visible.length === 0 ? (
            <div className="projects-empty">
              <p>{text.noMatch}</p>
              <button type="button" className="btn btn-outline" onClick={() => { setYear('all'); setPlace('all'); }}>{text.clear}</button>
            </div>
          ) : null}
          {visible.length ? (
            <div className="projects-board">
              {visible.map(({ item, index }, visibleIndex) => (
                <ProjectTile
                  key={item.id}
                  locale={locale}
                  href={`/${locale}/${base}/${item.slug}`}
                  anchorId={`${base}-${item.id}`}
                  item={item}
                  index={index}
                  featured={visible.length !== 2 && visibleIndex === 0}
                  kicker={text.item}
                  more={text.more}
                  contain={contain}
                />
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {items.length ? (
        <section className="projects-close">
          <div className="container-page">
            <div className="projects-close-inner">
              <div>
                <h2>{text.closeTitle}</h2>
                <p>{text.closeBody}</p>
              </div>
              <a className="btn btn-gold" href={`/${locale}/contact`}>
                {text.closeCta}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
