'use client';

import { useEffect, useState } from 'react';
import { isSafeSlug, normalizeSlug, parseContactPage, serializeContactPage } from '@alsakr/contracts';
import { ExternalLink, FileText } from 'lucide-react';
import { AboutFields, aboutBody } from '@/components/admin/about-fields';
import { ContactAfterFields, contactBody } from '@/components/admin/contact-fields';
import { PrivacyFields, privacyBody, privacyReadable } from '@/components/admin/privacy-fields';
import { toast } from '@/components/admin/toast';
import { staffFetch } from '@/lib/staff-api';

type Locale = 'ar' | 'en';
type Copy = { slug: string; title: string; body: string; seoTitle: string; seoDescription: string };
type Draft = Record<Locale, Copy>;
type PageTranslation = Copy & { locale: Locale; status?: string };
type PageRow = { id: string; key: string; revision: number; translations?: PageTranslation[] };

const PATHS: Record<string, string> = {
  about: '/about',
  privacy: '/privacy',
  contact: '/contact',
};

const ABOUT_SECTIONS = [
  { id: 'page', ar: 'اسم الصفحة', en: 'Page name', hintAr: 'العنوان الذي يظهر في القائمة وشريط المتصفح.', hintEn: 'The title in the menu and the browser tab.' },
  { id: 'hero', ar: 'أول الشاشة', en: 'Top of the page', hintAr: 'العنوان الكبير والنص والأزرار.', hintEn: 'The large title, text, and buttons.' },
  { id: 'story', ar: 'لماذا الصقر', en: 'Why ALSAKR', hintAr: 'النص والصورة في منتصف الصفحة.', hintEn: 'The text and photo in the middle of the page.' },
  { id: 'pillars', ar: 'طريقة الاستخدام', en: 'How to use', hintAr: 'البطاقات التي تشرح التصفح.', hintEn: 'The cards that explain browsing.' },
  { id: 'ways', ar: 'الكتالوج', en: 'Catalog', hintAr: 'خطوط المنتجات المعروضة.', hintEn: 'The product lines on display.' },
  { id: 'logos', ar: 'الشعارات', en: 'Logos', hintAr: 'شعارات تظهر تحت النص.', hintEn: 'Logos shown under the text.' },
  { id: 'links', ar: 'روابط تالية', en: 'Next links', hintAr: 'أزرار الانتقال لصفحات أخرى.', hintEn: 'Buttons that lead to other pages.' },
  { id: 'close', ar: 'الختام', en: 'Close', hintAr: 'آخر جزء قبل نهاية الصفحة.', hintEn: 'The last block on the page.' },
  { id: 'seo', ar: 'البحث', en: 'Search', hintAr: 'كيف تظهر الصفحة في نتائج البحث.', hintEn: 'How the page appears in search results.' },
] as const;

const PRIVACY_SECTIONS = [
  { id: 'page', ar: 'اسم الصفحة', en: 'Page name', hintAr: 'العنوان، والمقدمة، وتاريخ التحديث.', hintEn: 'The title, introduction, and update date.' },
  { id: 'promises', ar: 'البطاقات', en: 'Cards', hintAr: 'الثلاث بطاقات تحت العنوان.', hintEn: 'The three cards under the title.' },
  { id: 'sections', ar: 'الأقسام', en: 'Sections', hintAr: 'عدّل قسمًا واحدًا في كل مرة.', hintEn: 'Edit one section at a time.' },
  { id: 'close', ar: 'بطاقة الجانب', en: 'Side card', hintAr: 'البطاقة الثابتة بجانب النص.', hintEn: 'The card that stays beside the text.' },
  { id: 'seo', ar: 'البحث', en: 'Search', hintAr: 'كيف تظهر الصفحة في نتائج البحث.', hintEn: 'How the page appears in search results.' },
] as const;

const CONTACT_SECTIONS = [
  { id: 'content', ar: 'اسم الصفحة', en: 'Page name', hintAr: 'العنوان والنص فوق نموذج الرسالة.', hintEn: 'The title and text above the message form.' },
  { id: 'after', ar: 'بعد الإرسال', en: 'After sending', hintAr: 'الخطوات التي يراها الزائر بجانب النموذج.', hintEn: 'The steps shown beside the form.' },
  { id: 'seo', ar: 'البحث', en: 'Search', hintAr: 'كيف تظهر الصفحة في نتائج البحث.', hintEn: 'How the page appears in search results.' },
] as const;

const SIMPLE_SECTIONS = [
  { id: 'content', ar: 'النص', en: 'Text', hintAr: 'عنوان الصفحة ونصها.', hintEn: 'The page title and its text.' },
  { id: 'seo', ar: 'البحث', en: 'Search', hintAr: 'كيف تظهر الصفحة في نتائج البحث.', hintEn: 'How the page appears in search results.' },
] as const;

const EMPTY: Copy = { slug: '', title: '', body: '', seoTitle: '', seoDescription: '' };

function Required({ ar, children }: { ar: boolean; children: string }) {
  return <span className="field-label">{children}<abbr className="req" title={ar ? 'مطلوب' : 'Required'}>*</abbr></span>;
}

function readCopy(row: PageRow | undefined, code: Locale): Copy {
  const item = row?.translations?.find((entry) => entry.locale === code);
  return {
    slug: item?.slug ?? '',
    title: item?.title ?? '',
    body: item?.body ?? '',
    seoTitle: item?.seoTitle ?? '',
    seoDescription: item?.seoDescription ?? '',
  };
}

function readDraft(row: PageRow): Draft {
  return { ar: readCopy(row, 'ar'), en: readCopy(row, 'en') };
}

export function PagesDesk({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [rows, setRows] = useState<PageRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState('');
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [section, setSection] = useState('page');

  useEffect(() => {
    let active = true;
    staffFetch<{ items: PageRow[] }>('/admin/pages?page=1&pageSize=50')
      .then((payload) => {
        if (!active) return;
        const items = payload.items;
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
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const row = rows.find((item) => item.id === activeId) ?? null;
  const draft = row ? drafts[row.id] : null;
  const fields = draft?.[editLocale] ?? EMPTY;
  const dirty = row ? JSON.stringify(drafts[row.id]) !== saved[row.id] : false;
  const path = row ? PATHS[row.key] : undefined;
  const status = row?.translations?.find((item) => item.locale === editLocale)?.status;
  const sections = row?.key === 'about' ? ABOUT_SECTIONS : row?.key === 'privacy' ? PRIVACY_SECTIONS : row?.key === 'contact' ? CONTACT_SECTIONS : SIMPLE_SECTIONS;
  const activeSection = sections.some((item) => item.id === section) ? section : sections[0].id;

  function patch(code: Locale, next: Partial<Copy>) {
    if (!row) return;
    setDrafts((current) => {
      const section = current[row.id];
      if (!section) return current;
      return { ...current, [row.id]: { ...section, [code]: { ...section[code], ...next } } };
    });
  }

  function translationsOf(source: Draft) {
    const missing = ar ? 'أدخل العنوان والمسار والنص لإحدى اللغتين على الأقل.' : 'Enter a title, slug, and text for at least one language.';
    const items = (['ar', 'en'] as const).flatMap((code) => {
      const copy = source[code];
      const slug = normalizeSlug(copy.slug);
      const title = copy.title.trim();
      const body = copy.body.trim();
      const seoTitle = copy.seoTitle.trim();
      const seoDescription = copy.seoDescription.trim();
      if (!slug && !title && !body && !seoTitle && !seoDescription) return [];
      const language = code === 'ar' ? (ar ? 'العربية' : 'Arabic') : (ar ? 'الإنجليزية' : 'English');
      const readable = row?.key === 'contact' ? parseContactPage(body, code).lead.trim() : row?.key === 'privacy' ? privacyReadable(body, code) : body;
      if (!title || !readable || !isSafeSlug(slug)) {
        throw new Error(ar ? `أكمل العنوان والمسار والنص في ${language}.` : `Complete the title, slug, and text in ${language}.`);
      }
      const storedBody = row?.key === 'about' ? aboutBody(body, code, ar) : row?.key === 'privacy' ? privacyBody(body, code, ar) : row?.key === 'contact' ? contactBody(body, code, ar) : body;
      return [{ locale: code, slug, title, body: storedBody, ...(seoTitle ? { seoTitle } : {}), ...(seoDescription ? { seoDescription } : {}) }];
    });
    if (!items.length) throw new Error(missing);
    return items;
  }

  function remember(savedRow: PageRow) {
    const next = readDraft(savedRow);
    setRows((current) => current.map((item) => (item.id === savedRow.id ? savedRow : item)));
    setDrafts((current) => ({ ...current, [savedRow.id]: next }));
    setSaved((current) => ({ ...current, [savedRow.id]: JSON.stringify(next) }));
    setActiveId(savedRow.id);
  }

  async function write(source: Draft) {
    if (!row) throw new Error(ar ? 'لا توجد صفحة للتعديل.' : 'There is no page to edit.');
    return staffFetch<PageRow>(`/admin/pages/${row.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ revision: row.revision, translations: translationsOf(source) }),
    });
  }

  async function save() {
    if (!draft || !row || pending || !dirty) return;
    setPending(true);
    try {
      const base = await write(draft);
      remember(base);
      const published = await staffFetch<PageRow>(`/admin/pages/${base.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ locale: editLocale, revision: base.revision }),
      });
      remember(published);
      toast(ar ? 'تم الحفظ وظهرت التعديلات على الصفحة.' : 'Saved. The live page is updated.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    } finally {
      setPending(false);
    }
  }

  if (!loaded) {
    return (
      <div className="pages-desk">
        <div className="skeleton-card" style={{ height: '3rem' }} />
        <div className="skeleton-card" style={{ height: '18rem' }} />
      </div>
    );
  }

  const currentSection = sections.find((item) => item.id === activeSection) ?? sections[0];
  const basics = activeSection === 'page' || activeSection === 'content';

  return (
    <div className="pages-desk">
      <header className="desk-page-head">
        <div className="desk-page-copy">
          <p className="desk-eyebrow">{ar ? 'المحتوى' : 'Content'}</p>
          <h1>{ar ? 'الصفحات' : 'Pages'}</h1>
          <p>{ar ? 'اختر الصفحة من البطاقات، ثم القسم من القائمة. الحفظ ينشر اللغة التي تعدّلها.' : 'Choose a page, then a section. Saving publishes the language you are editing.'}</p>
        </div>
      </header>
      {rows.length ? (
        <div className="pages-switch" role="tablist" aria-label={ar ? 'الصفحات' : 'Pages'}>
          {rows.map((item) => {
            const label = item.translations?.find((entry) => entry.locale === locale)?.title || item.key;
            const selected = item.id === row?.id;
            return (
              <button key={item.id} className={selected ? 'pages-card is-active' : 'pages-card'} type="button" role="tab" aria-selected={selected} onClick={() => { setActiveId(item.id); setSection(item.key === 'about' || item.key === 'privacy' ? 'page' : 'content'); }}>
                <FileText className="icon" aria-hidden="true" />
                <strong>{label}</strong>
                <span dir="ltr">{PATHS[item.key] ? `/${locale}${PATHS[item.key]}` : item.key}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {row && draft && currentSection ? (
        <div className="pages-work">
          <nav className="pages-nav" aria-label={ar ? 'أقسام الصفحة' : 'Page sections'}>
            {sections.map((item) => (
              <button key={item.id} className={item.id === activeSection ? 'is-active' : ''} type="button" aria-current={item.id === activeSection ? 'true' : undefined} onClick={() => setSection(item.id)}>
                <strong>{ar ? item.ar : item.en}</strong>
                <span>{ar ? item.hintAr : item.hintEn}</span>
              </button>
            ))}
          </nav>
          <section className="pages-panel" role="tabpanel">
            <div className="pages-panel-head">
              <div>
                <h2>{ar ? currentSection.ar : currentSection.en}</h2>
                <p className="hint">{ar ? currentSection.hintAr : currentSection.hintEn}</p>
              </div>
              <div className="pages-panel-tools">
                <div className="home-lang" role="group" aria-label={ar ? 'اللغة التي تعدّلها' : 'Language you are editing'}>
                  <button type="button" className={editLocale === 'ar' ? 'is-active' : ''} aria-pressed={editLocale === 'ar'} onClick={() => setEditLocale('ar')}>العربية</button>
                  <button type="button" className={editLocale === 'en' ? 'is-active' : ''} aria-pressed={editLocale === 'en'} onClick={() => setEditLocale('en')}>English</button>
                </div>
                {path ? <a className="text-link" href={`/${editLocale}${path}`}><ExternalLink className="icon" aria-hidden="true" />{ar ? 'فتح الصفحة' : 'Open the page'}</a> : null}
                {status ? <span className={status === 'PUBLISHED' ? 'pill pill-ok' : 'pill pill-warn'}>{status === 'PUBLISHED' ? (ar ? 'منشور' : 'Published') : (ar ? 'مسودة' : 'Draft')}</span> : null}
              </div>
            </div>
            {basics ? (
              <div className="page-block">
                <label className="field">
                  <Required ar={ar}>{ar ? 'عنوان الصفحة' : 'Page title'}</Required>
                  <input required maxLength={200} value={fields.title} onChange={(event) => patch(editLocale, { title: event.target.value })} />
                </label>
                <label className="field">
                  <Required ar={ar}>{ar ? 'المسار' : 'Path'}</Required>
                  <input required dir="ltr" maxLength={160} value={fields.slug} onChange={(event) => patch(editLocale, { slug: event.target.value })} />
                  <small className="hint" dir="ltr">/{editLocale}/{normalizeSlug(fields.slug) || '…'}</small>
                </label>
              </div>
            ) : null}
            {row.key === 'about' && activeSection !== 'page' && activeSection !== 'seo' ? (
              <AboutFields ar={ar} locale={editLocale} section={activeSection} value={fields.body} onChange={(body) => patch(editLocale, { body })} />
            ) : null}
            {row.key === 'privacy' && activeSection !== 'seo' ? (
              <PrivacyFields ar={ar} locale={editLocale} section={activeSection} value={fields.body} onChange={(body) => patch(editLocale, { body })} />
            ) : null}
            {row.key === 'contact' && activeSection === 'content' ? (
              <label className="field">
                <Required ar={ar}>{ar ? 'النص فوق النموذج' : 'Text above the form'}</Required>
                <textarea className="page-body" required maxLength={50000} value={parseContactPage(fields.body, editLocale).lead} onChange={(event) => patch(editLocale, { body: serializeContactPage({ ...parseContactPage(fields.body, editLocale), lead: event.target.value }) })} />
              </label>
            ) : null}
            {row.key === 'contact' && activeSection === 'after' ? (
              <ContactAfterFields ar={ar} locale={editLocale} value={fields.body} onChange={(body) => patch(editLocale, { body })} />
            ) : null}
            {row.key !== 'about' && row.key !== 'contact' && row.key !== 'privacy' && activeSection === 'content' ? (
              <label className="field">
                <Required ar={ar}>{ar ? 'النص' : 'Body'}</Required>
                <textarea className="page-body" required maxLength={50000} value={fields.body} onChange={(event) => patch(editLocale, { body: event.target.value })} />
              </label>
            ) : null}
            {activeSection === 'seo' ? (
              <div className="page-block">
                <label className="field">
                  {ar ? 'عنوان الظهور في البحث' : 'Search title'}
                  <input maxLength={70} value={fields.seoTitle} onChange={(event) => patch(editLocale, { seoTitle: event.target.value })} />
                  <small className="hint">{ar ? 'اختياري. لو تركته فارغًا يُستخدم عنوان الصفحة.' : 'Optional. The page title is used when this is empty.'}</small>
                </label>
                <label className="field">
                  {ar ? 'وصف الظهور في البحث' : 'Search description'}
                  <textarea maxLength={200} value={fields.seoDescription} onChange={(event) => patch(editLocale, { seoDescription: event.target.value })} />
                  <small className="hint">{ar ? 'اختياري. لو تركته فارغًا تُستخدم مقدمة الصفحة.' : 'Optional. The page introduction is used when this is empty.'}</small>
                </label>
              </div>
            ) : null}
            <div className="pages-save">
              <p>{dirty ? (ar ? 'في تعديلات لم تُنشر بعد.' : 'These edits are not on the live page yet.') : (ar ? 'الصفحة المنشورة مطابقة لما تراه.' : 'The live page matches what you see.')}</p>
              <button className="btn btn-ink" type="button" disabled={pending || !dirty} onClick={() => void save()}>
                {pending ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? (editLocale === 'ar' ? 'حفظ ونشر العربية' : 'حفظ ونشر الإنجليزية') : (editLocale === 'ar' ? 'Save and publish Arabic' : 'Save and publish English'))}
              </button>
            </div>
          </section>
        </div>
      ) : <p className="desk-dashed">{ar ? 'لا توجد صفحات.' : 'No pages.'}</p>}
    </div>
  );
}
