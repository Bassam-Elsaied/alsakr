'use client';

import { isAboutPath, parseContactPage, serializeContactPage, type ContactPageCopy } from '@alsakr/contracts';
import { Plus, Trash2 } from 'lucide-react';

type Locale = 'ar' | 'en';

export function contactBody(body: string, locale: Locale, ar: boolean) {
  const copy = parseContactPage(body, locale);
  if (copy.links.some((item) => (item.label.trim() || item.href.trim()) && !isAboutPath(item.href))) {
    throw new Error(ar ? 'رابط «بعد الإرسال» يجب أن يبقى داخل الموقع، مثل /products.' : 'An after-sending link must stay on this site, such as /products.');
  }
  return serializeContactPage(copy);
}

export function ContactAfterFields({ ar, locale, value, onChange }: { ar: boolean; locale: Locale; value: string; onChange: (body: string) => void }) {
  const doc = parseContactPage(value, locale);
  function set(next: Partial<ContactPageCopy>) {
    onChange(serializeContactPage({ ...doc, ...next }));
  }
  return (
    <section className="page-block">
      <h3>{ar ? 'بعد الإرسال' : 'After sending'}</h3>
      <label className="check-line">
        <input type="checkbox" checked={doc.showAfter} onChange={(event) => set({ showAfter: event.target.checked })} />
        {ar ? 'إظهار القسم في صفحة التواصل' : 'Show this section on the contact page'}
      </label>
      {doc.showAfter ? (
        <>
          <label className="field">{ar ? 'عنوان القسم' : 'Section title'}<input maxLength={80} value={doc.afterTitle} onChange={(event) => set({ afterTitle: event.target.value })} /></label>
          {doc.steps.map((step, index) => (
            <div className="step-row" key={index}>
              <label className="field">{ar ? `خطوة ${index + 1}` : `Step ${index + 1}`}<input maxLength={180} value={step} onChange={(event) => set({ steps: doc.steps.map((item, itemIndex) => itemIndex === index ? event.target.value : item) })} /></label>
              <button className="btn btn-outline" type="button" onClick={() => set({ steps: doc.steps.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف' : 'Remove'}</button>
            </div>
          ))}
          {doc.steps.length < 6 ? (
            <button className="btn btn-outline" type="button" onClick={() => set({ steps: [...doc.steps, ''] })}><Plus className="icon" aria-hidden="true" />{ar ? 'إضافة خطوة' : 'Add a step'}</button>
          ) : null}
          {doc.links.map((item, index) => (
            <div className="pair" key={index}>
              <label className="field">{ar ? 'نص الزر' : 'Button'}<input maxLength={40} value={item.label} onChange={(event) => set({ links: doc.links.map((link, linkIndex) => linkIndex === index ? { ...link, label: event.target.value } : link) })} /></label>
              <label className="field">{ar ? 'الرابط' : 'Link'}<input dir="ltr" maxLength={300} value={item.href} onChange={(event) => set({ links: doc.links.map((link, linkIndex) => linkIndex === index ? { ...link, href: event.target.value } : link) })} /></label>
              <button className="btn btn-outline" type="button" onClick={() => set({ links: doc.links.filter((_, linkIndex) => linkIndex !== index) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف الزر' : 'Remove button'}</button>
            </div>
          ))}
          {doc.links.length < 4 ? (
            <button className="btn btn-outline" type="button" onClick={() => set({ links: [...doc.links, { label: '', href: '/' }] })}><Plus className="icon" aria-hidden="true" />{ar ? 'إضافة زر' : 'Add a button'}</button>
          ) : null}
        </>
      ) : <p className="hint">{ar ? 'القسم مخفي. فعّله مرة أخرى لو حابب يرجع للصفحة.' : 'The section is hidden. Turn it on again to put it back on the page.'}</p>}
    </section>
  );
}
