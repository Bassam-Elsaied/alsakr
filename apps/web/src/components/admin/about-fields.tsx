'use client';

import { useState, type ReactNode } from 'react';
import { isAboutPath, parseAboutPage, serializeAboutPage, type AboutCard, type AboutPageCopy } from '@alsakr/contracts';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { toast } from '@/components/admin/toast';
import { staffFetch } from '@/lib/staff-api';

type Locale = 'ar' | 'en';

export function aboutBody(body: string, locale: Locale, ar: boolean) {
  const copy = parseAboutPage(body, locale);
  const hrefs = [copy.primaryHref, copy.secondaryHref, copy.statsCtaHref, copy.closeHref, ...copy.links.map((item) => item.href)];
  const images = [copy.heroImageUrl, copy.storyImageUrl, ...copy.logos.map((item) => item.imageUrl), ...copy.links.map((item) => item.imageUrl)];
  if (hrefs.some((href) => href.trim() && !isAboutPath(href)) || images.some((href) => href.trim() && !isAboutPath(href))) {
    throw new Error(ar ? 'الرابط أو الصورة يجب أن يبقيا داخل الموقع، مثل /products أو صورة مرفوعة.' : 'A link or image must stay on this site, such as /products or an uploaded image.');
  }
  return serializeAboutPage(copy);
}

export function AboutFields({ ar, locale, section, value, onChange }: { ar: boolean; locale: Locale; section: string; value: string; onChange: (body: string) => void }) {
  const doc = parseAboutPage(value, locale);
  const [busy, setBusy] = useState('');
  function set(next: Partial<AboutPageCopy>) {
    onChange(JSON.stringify({ ...doc, ...next, v: 2 }));
  }
  async function upload(slot: string, file: File, apply: (url: string) => void) {
    const body = new FormData();
    body.set('file', file);
    setBusy(slot);
    try {
      const asset = await staffFetch<{ url: string }>('/admin/media/upload', { method: 'POST', body });
      apply(asset.url);
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Error', 'err');
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="page-blocks">
      {section === 'hero' ? <section className="page-block">
        <h3>{ar ? 'الغلاف' : 'Hero'}</h3>
        <div className="pair">
          <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.kicker} onChange={(event) => set({ kicker: event.target.value })} /></label>
          <label className="field">{ar ? 'السطر تحت العنوان' : 'Line under the title'}<input maxLength={180} value={doc.script} onChange={(event) => set({ script: event.target.value })} /></label>
          <label className="field">{ar ? 'السطر الأول من العنوان' : 'First line of the title'}<input maxLength={80} value={doc.headline} onChange={(event) => set({ headline: event.target.value })} /></label>
          <label className="field">{ar ? 'تكملة العنوان' : 'Second line of the title'}<input maxLength={80} value={doc.headlineAccent} onChange={(event) => set({ headlineAccent: event.target.value })} /></label>
        </div>
        <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={2000} value={doc.lead} onChange={(event) => set({ lead: event.target.value })} /></label>
        <div className="pair">
          <label className="field">{ar ? 'الزر الأساسي' : 'Primary button'}<input maxLength={80} value={doc.primaryLabel} onChange={(event) => set({ primaryLabel: event.target.value })} /></label>
          <label className="field">{ar ? 'رابطه' : 'Its link'}<input dir="ltr" maxLength={300} value={doc.primaryHref} onChange={(event) => set({ primaryHref: event.target.value })} /></label>
          <label className="field">{ar ? 'الزر الثاني' : 'Second button'}<input maxLength={80} value={doc.secondaryLabel} onChange={(event) => set({ secondaryLabel: event.target.value })} /></label>
          <label className="field">{ar ? 'رابطه' : 'Its link'}<input dir="ltr" maxLength={300} value={doc.secondaryHref} onChange={(event) => set({ secondaryHref: event.target.value })} /></label>
        </div>
      </section> : null}

      {section === 'story' ? <ToggleBlock ar={ar} title={ar ? 'لماذا الصقر' : 'Why ALSAKR'} checked={doc.showStory} onToggle={(showStory) => set({ showStory })}>
        <div className="pair">
          <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.storyKicker} onChange={(event) => set({ storyKicker: event.target.value })} /></label>
          <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={doc.storyTitle} onChange={(event) => set({ storyTitle: event.target.value })} /></label>
          <label className="field">{ar ? 'تكملة العنوان' : 'Second line of the title'}<input maxLength={80} value={doc.storyAccent} onChange={(event) => set({ storyAccent: event.target.value })} /></label>
        </div>
        <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={2000} value={doc.storyBody} onChange={(event) => set({ storyBody: event.target.value })} /></label>
        <PhotoField
          ar={ar}
          busy={busy === 'story'}
          imageUrl={doc.storyImageUrl}
          alt={doc.storyImageAlt}
          onAlt={(storyImageAlt) => set({ storyImageAlt })}
          onFile={(file) => void upload('story', file, (storyImageUrl) => set({ storyImageUrl }))}
          onClear={() => set({ storyImageUrl: '' })}
        />
      </ToggleBlock> : null}

      {section === 'pillars' ? <CardBlock
        ar={ar}
        title={ar ? 'ثلاث بطاقات' : 'Three cards'}
        checked={doc.showPillars}
        onToggle={(showPillars) => set({ showPillars })}
        kicker={doc.pillarsKicker}
        heading={doc.pillarsTitle}
        accent={doc.pillarsAccent}
        intro={doc.pillarsIntro}
        cards={doc.pillars}
        max={3}
        onKicker={(pillarsKicker) => set({ pillarsKicker })}
        onHeading={(pillarsTitle) => set({ pillarsTitle })}
        onAccent={(pillarsAccent) => set({ pillarsAccent })}
        onIntro={(pillarsIntro) => set({ pillarsIntro })}
        onCards={(pillars) => set({ pillars })}
      /> : null}

      {section === 'ways' ? <CardBlock
        ar={ar}
        title={ar ? 'بطاقات الكتالوج' : 'Catalog cards'}
        checked={doc.showWays}
        onToggle={(showWays) => set({ showWays })}
        kicker={doc.waysKicker}
        heading={doc.waysTitle}
        accent={doc.waysAccent}
        intro={doc.waysIntro}
        cards={doc.ways}
        max={6}
        onKicker={(waysKicker) => set({ waysKicker })}
        onHeading={(waysTitle) => set({ waysTitle })}
        onAccent={(waysAccent) => set({ waysAccent })}
        onIntro={(waysIntro) => set({ waysIntro })}
        onCards={(ways) => set({ ways })}
      /> : null}

      {section === 'logos' ? <ToggleBlock ar={ar} title={ar ? 'الشعارات' : 'Logos'} checked={doc.showLogos} onToggle={(showLogos) => set({ showLogos })}>
        <label className="field">{ar ? 'عنوان القسم' : 'Section title'}<input maxLength={120} value={doc.logosTitle} onChange={(event) => set({ logosTitle: event.target.value })} /></label>
        {doc.logos.map((item, index) => (
          <div className="step-row" key={index}>
            <label className="field">{ar ? 'الاسم' : 'Name'}<input maxLength={80} value={item.name} onChange={(event) => set({ logos: replaceAt(doc.logos, index, { ...item, name: event.target.value }) })} /></label>
            <PhotoField
              ar={ar}
              busy={busy === `logo-${index}`}
              imageUrl={item.imageUrl}
              alt={item.imageAlt}
              onAlt={(imageAlt) => set({ logos: replaceAt(doc.logos, index, { ...item, imageAlt }) })}
              onFile={(file) => void upload(`logo-${index}`, file, (imageUrl) => set({ logos: replaceAt(doc.logos, index, { ...item, imageUrl }) }))}
              onClear={() => set({ logos: replaceAt(doc.logos, index, { ...item, imageUrl: '' }) })}
            />
            <button className="btn btn-outline" type="button" onClick={() => set({ logos: doc.logos.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف' : 'Remove'}</button>
          </div>
        ))}
        <RowActions ar={ar} canAdd={doc.logos.length < 18} onAdd={() => set({ logos: [...doc.logos, { name: '', imageUrl: '', imageAlt: '' }] })} addLabel={ar ? 'إضافة شعار' : 'Add a logo'} />
      </ToggleBlock> : null}

      {section === 'links' ? <ToggleBlock ar={ar} title={ar ? 'الروابط' : 'Links'} checked={doc.showLinks} onToggle={(showLinks) => set({ showLinks })}>
        <div className="pair">
          <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.linksKicker} onChange={(event) => set({ linksKicker: event.target.value })} /></label>
          <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={doc.linksTitle} onChange={(event) => set({ linksTitle: event.target.value })} /></label>
        </div>
        {doc.links.map((item, index) => (
          <div className="step-row" key={index}>
            <div className="pair">
              <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={item.title} onChange={(event) => set({ links: replaceAt(doc.links, index, { ...item, title: event.target.value }) })} /></label>
              <label className="field">{ar ? 'الرابط' : 'Link'}<input dir="ltr" maxLength={300} value={item.href} onChange={(event) => set({ links: replaceAt(doc.links, index, { ...item, href: event.target.value }) })} /></label>
            </div>
            <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={240} value={item.text} onChange={(event) => set({ links: replaceAt(doc.links, index, { ...item, text: event.target.value }) })} /></label>
            <PhotoField
              ar={ar}
              busy={busy === `link-${index}`}
              imageUrl={item.imageUrl}
              alt={item.imageAlt}
              onAlt={(imageAlt) => set({ links: replaceAt(doc.links, index, { ...item, imageAlt }) })}
              onFile={(file) => void upload(`link-${index}`, file, (imageUrl) => set({ links: replaceAt(doc.links, index, { ...item, imageUrl }) }))}
              onClear={() => set({ links: replaceAt(doc.links, index, { ...item, imageUrl: '' }) })}
            />
            <button className="btn btn-outline" type="button" onClick={() => set({ links: doc.links.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف' : 'Remove'}</button>
          </div>
        ))}
        <RowActions ar={ar} canAdd={doc.links.length < 3} onAdd={() => set({ links: [...doc.links, { title: '', text: '', href: '/', imageUrl: '', imageAlt: '' }] })} addLabel={ar ? 'إضافة رابط' : 'Add a link'} />
      </ToggleBlock> : null}

      {section === 'close' ? <ToggleBlock ar={ar} title={ar ? 'الختام' : 'Closing'} checked={doc.showClose} onToggle={(showClose) => set({ showClose })}>
        <div className="pair">
          <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={doc.closeKicker} onChange={(event) => set({ closeKicker: event.target.value })} /></label>
          <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={doc.closeTitle} onChange={(event) => set({ closeTitle: event.target.value })} /></label>
          <label className="field">{ar ? 'تكملة العنوان' : 'Second line of the title'}<input maxLength={80} value={doc.closeAccent} onChange={(event) => set({ closeAccent: event.target.value })} /></label>
          <label className="field">{ar ? 'نص الزر' : 'Button'}<input maxLength={80} value={doc.closeLabel} onChange={(event) => set({ closeLabel: event.target.value })} /></label>
          <label className="field">{ar ? 'رابط الزر' : 'Button link'}<input dir="ltr" maxLength={300} value={doc.closeHref} onChange={(event) => set({ closeHref: event.target.value })} /></label>
          <label className="field">{ar ? 'سطر إضافي' : 'Extra line'}<input maxLength={160} value={doc.closeNote} onChange={(event) => set({ closeNote: event.target.value })} /></label>
        </div>
        <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={500} value={doc.closeBody} onChange={(event) => set({ closeBody: event.target.value })} /></label>
      </ToggleBlock> : null}
      {section === 'story' || section === 'logos' || section === 'links' ? <p className="hint">{ar ? 'بعد اختيار الصورة اضغط حفظ ونشر. الرابط داخل الموقع ومن غير اللغة، مثل /products.' : 'After choosing an image, press save and publish. Keep the link on this site and without the language, such as /products.'}</p> : null}
    </div>
  );
}

function ToggleBlock({ ar, title, checked, onToggle, children }: { ar: boolean; title: string; checked: boolean; onToggle: (value: boolean) => void; children: ReactNode }) {
  return (
    <section className="page-block">
      <h3>{title}</h3>
      <label className="check-line">
        <input type="checkbox" checked={checked} onChange={(event) => onToggle(event.target.checked)} />
        {ar ? 'إظهار القسم' : 'Show this section'}
      </label>
      {children}
    </section>
  );
}

function CardBlock({
  ar, title, checked, onToggle, kicker, heading, accent, intro, cards, max, onKicker, onHeading, onAccent, onIntro, onCards,
}: {
  ar: boolean;
  title: string;
  checked: boolean;
  onToggle: (value: boolean) => void;
  kicker: string;
  heading: string;
  accent: string;
  intro: string;
  cards: AboutCard[];
  max: number;
  onKicker: (value: string) => void;
  onHeading: (value: string) => void;
  onAccent: (value: string) => void;
  onIntro: (value: string) => void;
  onCards: (value: AboutCard[]) => void;
}) {
  return (
    <ToggleBlock ar={ar} title={title} checked={checked} onToggle={onToggle}>
      <div className="pair">
        <label className="field">{ar ? 'سطر فوق العنوان' : 'Line above the title'}<input maxLength={80} value={kicker} onChange={(event) => onKicker(event.target.value)} /></label>
        <label className="field">{ar ? 'العنوان' : 'Title'}<input maxLength={80} value={heading} onChange={(event) => onHeading(event.target.value)} /></label>
        <label className="field">{ar ? 'تكملة العنوان' : 'Second line of the title'}<input maxLength={80} value={accent} onChange={(event) => onAccent(event.target.value)} /></label>
      </div>
      <label className="field">{ar ? 'المقدمة' : 'Introduction'}<textarea maxLength={240} value={intro} onChange={(event) => onIntro(event.target.value)} /></label>
      {cards.map((card, index) => (
        <div className="step-row" key={index}>
          <label className="field">{ar ? `بطاقة ${index + 1}` : `Card ${index + 1}`}<input maxLength={80} value={card.title} onChange={(event) => onCards(replaceAt(cards, index, { ...card, title: event.target.value }))} /></label>
          <label className="field">{ar ? 'النص' : 'Text'}<textarea maxLength={400} value={card.text} onChange={(event) => onCards(replaceAt(cards, index, { ...card, text: event.target.value }))} /></label>
          <div className="home-actions">
            <button className="btn btn-outline" type="button" disabled={index === 0} onClick={() => onCards(moveItem(cards, index, -1))}>{ar ? 'أعلى' : 'Up'}</button>
            <button className="btn btn-outline" type="button" disabled={index === cards.length - 1} onClick={() => onCards(moveItem(cards, index, 1))}>{ar ? 'أسفل' : 'Down'}</button>
            <button className="btn btn-outline" type="button" onClick={() => onCards(cards.filter((_, item) => item !== index))}><Trash2 className="icon" aria-hidden="true" />{ar ? 'حذف' : 'Remove'}</button>
          </div>
        </div>
      ))}
      <RowActions ar={ar} canAdd={cards.length < max} onAdd={() => onCards([...cards, { title: '', text: '' }])} addLabel={ar ? 'إضافة بطاقة' : 'Add a card'} />
    </ToggleBlock>
  );
}

function PhotoField({ ar, busy, imageUrl, alt, onAlt, onFile, onClear }: { ar: boolean; busy: boolean; imageUrl: string; alt: string; onAlt: (value: string) => void; onFile: (file: File) => void; onClear: () => void }) {
  return (
    <div className="step-row">
      <label className={`slide-photo${busy ? ' is-busy' : ''}`}>
        {imageUrl ? <img src={imageUrl} alt="" /> : (
          <span className="slide-photo-empty"><ImagePlus className="icon" aria-hidden="true" />{ar ? 'لا توجد صورة بعد' : 'No image yet'}</span>
        )}
        <span className="btn btn-gold"><ImagePlus className="icon" aria-hidden="true" />{busy ? (ar ? 'جارٍ رفع الصورة' : 'Uploading image') : (imageUrl ? (ar ? 'تغيير الصورة' : 'Change image') : (ar ? 'اختيار صورة' : 'Choose image'))}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} aria-label={ar ? 'صورة' : 'Image'} onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); event.target.value = ''; }} />
      </label>
      <label className="field">{ar ? 'وصف الصورة' : 'Image description'}<input maxLength={160} value={alt} onChange={(event) => onAlt(event.target.value)} /></label>
      {imageUrl ? <button className="btn btn-outline" type="button" onClick={onClear}>{ar ? 'إزالة الصورة' : 'Remove image'}</button> : null}
    </div>
  );
}

function RowActions({ ar, canAdd, onAdd, addLabel }: { ar: boolean; canAdd: boolean; onAdd: () => void; addLabel: string }) {
  return (
    <button className="btn btn-outline" type="button" disabled={!canAdd} onClick={onAdd}>
      <Plus className="icon" aria-hidden="true" />
      {addLabel}
    </button>
  );
}

function replaceAt<T>(items: T[], index: number, next: T) {
  return items.map((item, itemIndex) => (itemIndex === index ? next : item));
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const current = next[index];
  const swapped = next[target];
  if (current === undefined || swapped === undefined) return items;
  next[index] = swapped;
  next[target] = current;
  return next;
}
