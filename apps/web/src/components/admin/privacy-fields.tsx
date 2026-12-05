'use client';

import { useState } from 'react';
import { formatPrivacyDate, isAboutPath, parsePrivacyPage, privacyDateIso, serializePrivacyPage, type PrivacyPageCopy, type PrivacySection } from '@alsakr/contracts';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';

type Locale = 'ar' | 'en';

export function privacyReadable(body: string, locale: Locale) {
  const copy = parsePrivacyPage(body, locale);
  return Boolean(copy.headline.trim() || copy.lead.trim() || copy.sections.some((item) => item.title.trim() || item.body.trim()));
}

export function privacyBody(body: string, locale: Locale, ar: boolean) {
  const copy = parsePrivacyPage(body, locale);
  if (copy.closeHref.trim() && !isAboutPath(copy.closeHref)) {
    throw new Error(ar ? 'رابط زر الختام يجب أن يبقى داخل الموقع، مثل /contact.' : 'The closing button link must stay on this site, such as /contact.');
  }
  return serializePrivacyPage(copy);
}

function replaceAt<T>(items: T[], index: number, next: T) {
  return items.map((item, itemIndex) => (itemIndex === index ? next : item));
}

function move<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [row] = next.splice(index, 1);
  next.splice(target, 0, row);
  return next;
}

export function PrivacyFields({ ar, locale, section, value, onChange }: { ar: boolean; locale: Locale; section: string; value: string; onChange: (body: string) => void }) {
  const doc = parsePrivacyPage(value, locale);
  const [open, setOpen] = useState(0);
  function set(next: Partial<PrivacyPageCopy>) {
    onChange(serializePrivacyPage({ ...doc, ...next }));
  }
  function setSection(index: number, next: Partial<PrivacySection>) {
    set({ sections: replaceAt(doc.sections, index, { ...doc.sections[index], ...next }) });
  }
  return (
    <div className="page-blocks">
      {section === 'page' ? (
        <section className="page-block">
          <h3>{ar ? 'الغلاف' : 'Hero'}</h3>
          <div className="pair">
            <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.kicker} onChange={(event) => set({ kicker: event.target.value })} /></label>
            <label className="field">{ar ? 'عنوان قائمة المحتويات' : 'Contents label'}<input maxLength={40} value={doc.tocLabel} onChange={(event) => set({ tocLabel: event.target.value })} /></label>
            <label className="field">{ar ? 'السطر الأول من العنوان' : 'First line of the title'}<input maxLength={80} value={doc.headline} onChange={(event) => set({ headline: event.target.value })} /></label>
            <label className="field">{ar ? 'السطر الثاني' : 'Second line'}<input maxLength={80} value={doc.headlineAccent} onChange={(event) => set({ headlineAccent: event.target.value })} /></label>
          </div>
          <label className="field">{ar ? 'المقدمة' : 'Introduction'}<textarea maxLength={2000} value={doc.lead} onChange={(event) => set({ lead: event.target.value })} /></label>
          <label className="check-line">
            <input type="checkbox" checked={doc.showUpdated} onChange={(event) => set({ showUpdated: event.target.checked })} />
            {ar ? 'إظهار تاريخ التحديث' : 'Show the update date'}
          </label>
          {doc.showUpdated ? (
            <div className="pair">
              <label className="field">{ar ? 'عبارة التاريخ' : 'Date label'}<input maxLength={40} value={doc.updatedLabel} onChange={(event) => set({ updatedLabel: event.target.value })} /></label>
              <label className="field">
                {ar ? 'التاريخ' : 'Date'}
                <input
                  type="date"
                  dir="ltr"
                  min="1900-01-01"
                  max="2100-12-31"
                  value={privacyDateIso(doc.updated)}
                  onChange={(event) => set({ updated: event.target.value ? formatPrivacyDate(event.target.value, locale) : '' })}
                />
                {doc.updated.trim() && !privacyDateIso(doc.updated) ? <small className="hint">{ar ? `النص الحالي: ${doc.updated}` : `Current text: ${doc.updated}`}</small> : null}
              </label>
            </div>
          ) : null}
          <label className="check-line">
            <input type="checkbox" checked={doc.showToc} onChange={(event) => set({ showToc: event.target.checked })} />
            {ar ? 'إظهار الفهرس' : 'Show the contents list'}
          </label>
        </section>
      ) : null}

      {section === 'promises' ? (
        <section className="page-block">
          <h3>{ar ? 'البطاقات' : 'Cards'}</h3>
          <label className="check-line">
            <input type="checkbox" checked={doc.showPromises} onChange={(event) => set({ showPromises: event.target.checked })} />
            {ar ? 'إظهار البطاقات' : 'Show the cards'}
          </label>
          {doc.showPromises ? doc.promises.map((item, index) => (
            <div className="step-row" key={index}>
              <label className="field">{ar ? `عنوان البطاقة ${index + 1}` : `Card ${index + 1} title`}<input maxLength={80} value={item.title} onChange={(event) => set({ promises: replaceAt(doc.promises, index, { ...item, title: event.target.value }) })} /></label>
              <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={400} value={item.text} onChange={(event) => set({ promises: replaceAt(doc.promises, index, { ...item, text: event.target.value }) })} /></label>
              <button className="btn btn-outline" type="button" onClick={() => set({ promises: doc.promises.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف البطاقة' : 'Remove card'}</button>
            </div>
          )) : <p className="hint">{ar ? 'البطاقات مخفية. فعّلها لو حابب ترجع للصفحة.' : 'The cards are hidden. Turn them on to put them back.'}</p>}
          {doc.showPromises && doc.promises.length < 4 ? (
            <button className="btn btn-outline" type="button" onClick={() => set({ promises: [...doc.promises, { title: '', text: '' }] })}><Plus className="icon" aria-hidden="true" />{ar ? 'إضافة بطاقة' : 'Add a card'}</button>
          ) : null}
        </section>
      ) : null}

      {section === 'sections' ? (
        <section className="page-block">
          <div className="section-picker" role="listbox" aria-label={ar ? 'أقسام السياسة' : 'Policy sections'}>
            {doc.sections.map((item, index) => (
              <button key={index} className={index === Math.min(open, doc.sections.length - 1) ? 'is-active' : ''} type="button" onClick={() => setOpen(index)}>
                <b>{String(index + 1).padStart(2, '0')}</b>
                <span>{item.title.trim() || (ar ? 'قسم بلا عنوان' : 'Untitled section')}</span>
                {item.shown ? null : <em>{ar ? 'مخفي' : 'Hidden'}</em>}
              </button>
            ))}
          </div>
          {doc.sections.length ? (() => {
            const index = Math.min(open, doc.sections.length - 1);
            const item = doc.sections[index];
            if (!item) return null;
            return (
              <div className="step-row">
                <div className="pair">
                  <label className="field">{ar ? 'عنوان القسم' : 'Section title'}<input maxLength={120} value={item.title} onChange={(event) => setSection(index, { title: event.target.value })} /></label>
                  <label className="check-line">
                    <input type="checkbox" checked={item.shown} onChange={(event) => setSection(index, { shown: event.target.checked })} />
                    {ar ? 'إظهار هذا القسم في الصفحة' : 'Show this section on the page'}
                  </label>
                </div>
                <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={1200} value={item.body} onChange={(event) => setSection(index, { body: event.target.value })} /></label>
                {item.items.map((bullet, bulletIndex) => (
                  <div className="pair" key={bulletIndex}>
                    <label className="field">{ar ? `نقطة ${bulletIndex + 1}` : `Point ${bulletIndex + 1}`}<input maxLength={240} value={bullet} onChange={(event) => setSection(index, { items: replaceAt(item.items, bulletIndex, event.target.value) })} /></label>
                    <button className="btn btn-outline" type="button" onClick={() => setSection(index, { items: item.items.filter((_, itemIndex) => itemIndex !== bulletIndex) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف النقطة' : 'Remove point'}</button>
                  </div>
                ))}
                <div className="home-actions">
                  {item.items.length < 8 ? <button className="btn btn-outline" type="button" onClick={() => setSection(index, { items: [...item.items, ''] })}><Plus className="icon" aria-hidden="true" />{ar ? 'إضافة نقطة' : 'Add a point'}</button> : null}
                  <button className="btn btn-outline" type="button" disabled={index === 0} onClick={() => { set({ sections: move(doc.sections, index, -1) }); setOpen(index - 1); }}><ChevronUp className="icon" aria-hidden="true" />{ar ? 'أعلى' : 'Up'}</button>
                  <button className="btn btn-outline" type="button" disabled={index === doc.sections.length - 1} onClick={() => { set({ sections: move(doc.sections, index, 1) }); setOpen(index + 1); }}><ChevronDown className="icon" aria-hidden="true" />{ar ? 'أسفل' : 'Down'}</button>
                  <button className="btn btn-outline" type="button" onClick={() => { set({ sections: doc.sections.filter((_, itemIndex) => itemIndex !== index) }); setOpen(Math.max(0, index - 1)); }}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف القسم' : 'Remove section'}</button>
                </div>
              </div>
            );
          })() : null}
          {doc.sections.length < 14 ? (
            <button className="btn btn-outline" type="button" onClick={() => { set({ sections: [...doc.sections, { title: '', body: '', items: [], shown: true }] }); setOpen(doc.sections.length); }}><Plus className="icon" aria-hidden="true" />{ar ? 'إضافة قسم' : 'Add a section'}</button>
          ) : null}
        </section>
      ) : null}

      {section === 'close' ? (
        <section className="page-block">
          <h3>{ar ? 'الختام' : 'Close'}</h3>
          <label className="check-line">
            <input type="checkbox" checked={doc.showClose} onChange={(event) => set({ showClose: event.target.checked })} />
            {ar ? 'إظهار بطاقة الختام' : 'Show the closing card'}
          </label>
          {doc.showClose ? (
            <>
              <div className="pair">
                <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.closeKicker} onChange={(event) => set({ closeKicker: event.target.value })} /></label>
                <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={doc.closeTitle} onChange={(event) => set({ closeTitle: event.target.value })} /></label>
              </div>
              <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={600} value={doc.closeBody} onChange={(event) => set({ closeBody: event.target.value })} /></label>
              <div className="pair">
                <label className="field">{ar ? 'نص الزر' : 'Button'}<input maxLength={40} value={doc.closeLabel} onChange={(event) => set({ closeLabel: event.target.value })} /></label>
                <label className="field">{ar ? 'رابط الزر' : 'Button link'}<input dir="ltr" maxLength={300} value={doc.closeHref} onChange={(event) => set({ closeHref: event.target.value })} /></label>
                <label className="field">{ar ? 'زر واتساب' : 'WhatsApp button'}<input maxLength={40} value={doc.closeWhatsappLabel} onChange={(event) => set({ closeWhatsappLabel: event.target.value })} /></label>
              </div>
              <p className="hint">{ar ? 'الهاتف والبريد والعنوان وواتساب وأوقات العمل تُقرأ من الإعدادات. زر واتساب يظهر فقط إذا كان الرقم موجودًا هناك.' : 'Phone, email, address, WhatsApp, and hours come from Settings. The WhatsApp button appears only when that number is saved there.'}</p>
            </>
          ) : <p className="hint">{ar ? 'البطاقة مخفية. فعّلها لو حابب ترجع للصفحة.' : 'The card is hidden. Turn it on to put it back.'}</p>}
        </section>
      ) : null}
    </div>
  );
}
