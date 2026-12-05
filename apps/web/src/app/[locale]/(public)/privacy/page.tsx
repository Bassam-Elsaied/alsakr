import type { Metadata } from 'next';
import { Clock3, Mail, MapPin, MessageCircle, Phone, Share2 } from 'lucide-react';
import { isAboutPath, parsePrivacyPage, privacyDateIso, safeAboutPath } from '@alsakr/contracts';
import { cmsMetadata } from '@/components/public/cms-page';
import { PrivacyToc } from '@/components/public/privacy-toc';
import { apiGet, type Settings } from '@/lib/api';
import { whatsappHref } from '@/lib/social';
import { notFound } from 'next/navigation';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return cmsMetadata(locale === 'en' ? 'en' : 'ar', 'privacy', '/privacy');
}

const DAYS = {
  ar: ['', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'],
  en: ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

function withLocale(locale: string, href: string) {
  const path = safeAboutPath(href, '/contact').replace(/^\/(ar|en)(?=\/|$)/, '') || '/contact';
  return `/${locale}${path.startsWith('/') ? path : `/${path}`}`;
}

function channelHref(kind: string, value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  if (kind === 'email' || value.includes('@')) return `mailto:${value}`;
  if (kind === 'whatsapp') return whatsappHref(value);
  if (kind === 'phone') return `tel:${value.replace(/[^\d+]/g, '')}`;
  return '';
}

function channelLabel(kind: string, locale: 'ar' | 'en') {
  const labels = {
    phone: locale === 'ar' ? 'هاتف' : 'Phone',
    email: locale === 'ar' ? 'بريد' : 'Email',
    whatsapp: 'WhatsApp',
    address: locale === 'ar' ? 'العنوان' : 'Address',
  } as const;
  return labels[kind as keyof typeof labels] ?? (locale === 'ar' ? 'تواصل' : 'Contact');
}

function iconFor(kind: string) {
  if (kind === 'email') return Mail;
  if (kind === 'phone') return Phone;
  if (kind === 'whatsapp') return MessageCircle;
  if (kind === 'address') return MapPin;
  return Share2;
}

function clock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

function httpUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const ar = safeLocale === 'ar';
  const [page, settings] = await Promise.all([
    apiGet<{ title: string; body: string }>(`/public/pages/privacy?locale=${safeLocale}`),
    apiGet<Settings>(`/public/settings?locale=${safeLocale}`).catch(() => null),
  ]);
  if (!page) notFound();

  const doc = parsePrivacyPage(page.body, safeLocale);
  const headline = doc.headline.trim() || page.title;
  const promises = doc.promises.filter((item) => item.title.trim() || item.text.trim());
  const sections = doc.sections.flatMap((item, index) => {
    const title = item.title.trim();
    const body = item.body.trim();
    const items = item.items.map((entry) => entry.trim()).filter(Boolean);
    if (!item.shown || (!title && !body && !items.length)) return [];
    return [{ ...item, title, body, items, id: `privacy-${index + 1}`, number: String(index + 1).padStart(2, '0') }];
  });
  const toc = sections.filter((item) => item.title);
  const channels = settings?.channels ?? [];
  const hours = settings?.hours ?? [];
  const whatsappChannel = channels.find((item) => item.kind === 'whatsapp');
  const whatsappSocial = (settings?.socialLinks ?? []).find((item) => /whatsapp|واتس/i.test(item.network));
  const whatsapp = whatsappHref(whatsappChannel?.value || '') || (whatsappSocial ? whatsappHref(whatsappSocial.url) || httpUrl(whatsappSocial.url) : '');
  const listed = channels.filter((item) => item.kind !== 'whatsapp');
  const showClose = doc.showClose && Boolean(doc.closeTitle.trim() || doc.closeBody.trim() || doc.closeLabel.trim() || listed.length || hours.length || whatsapp);
  const closeHref = isAboutPath(doc.closeHref) ? withLocale(safeLocale, doc.closeHref) : `/${safeLocale}/contact`;

  return (
    <article className="privacy-page">
      <header className="privacy-hero">
        <div className="container-page">
          <nav className="about-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href={`/${safeLocale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
            <span />
            <strong>{page.title}</strong>
          </nav>
          {doc.kicker.trim() ? (
            <p className="about-kicker">
              <span />
              {doc.kicker}
            </p>
          ) : null}
          <h1>
            {headline}
            {doc.headlineAccent.trim() ? <span className="about-accent">{doc.headlineAccent}</span> : null}
          </h1>
          {doc.lead.trim() ? <p className="about-lead privacy-lead">{doc.lead}</p> : null}
          {doc.showUpdated && (doc.updatedLabel.trim() || doc.updated.trim()) ? (
            <p className="privacy-updated">
              {doc.updatedLabel.trim()} {doc.updated.trim() ? <time dateTime={privacyDateIso(doc.updated) || undefined}>{doc.updated}</time> : null}
            </p>
          ) : null}
          {doc.showPromises && promises.length ? (
            <ul className="privacy-promises">
              {promises.map((item, index) => (
                <li key={`${item.title}-${index}`}>
                  {item.title.trim() ? (
                    <h2>
                      <span />
                      {item.title}
                    </h2>
                  ) : null}
                  {item.text.trim() ? <p>{item.text}</p> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      {toc.length || sections.length || showClose ? (
        <div className="container-page privacy-layout">
          {doc.showToc && toc.length ? <PrivacyToc label={doc.tocLabel.trim()} items={toc.map((item) => ({ id: item.id, number: item.number, title: item.title }))} /> : null}
          {sections.length ? (
            <div className="privacy-copy">
              {sections.map((item) => (
                <section className="privacy-section" id={item.id} key={item.id}>
                  {item.title ? <h2>{item.title}</h2> : null}
                  {item.body ? <p>{item.body}</p> : null}
                  {item.items.length ? (
                    <ul>
                      {item.items.map((entry) => (
                        <li key={entry}>
                          <span />
                          {entry}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>
          ) : null}
          {showClose ? (
            <aside className="privacy-aside">
              {doc.closeKicker.trim() ? (
                <p className="about-kicker">
                  <span />
                  {doc.closeKicker}
                </p>
              ) : null}
              {doc.closeTitle.trim() ? <h2>{doc.closeTitle}</h2> : null}
              {doc.closeBody.trim() ? <p>{doc.closeBody}</p> : null}
              {listed.length || hours.length ? (
                <dl>
                  {listed.map((channel) => {
                    const Icon = iconFor(channel.kind);
                    const href = channelHref(channel.kind, channel.value);
                    return (
                      <div key={`${channel.kind}-${channel.value}`}>
                        <dt>{channelLabel(channel.kind, safeLocale)}</dt>
                        <dd>
                          <Icon className="icon icon-sm" aria-hidden="true" />
                          {href ? (
                            <a href={href}>
                              <bdi dir="ltr">{channel.value}</bdi>
                            </a>
                          ) : (
                            <bdi dir="ltr">{channel.value}</bdi>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                  {hours.length ? (
                    <div>
                      <dt>{ar ? 'أوقات العمل' : 'Hours'}</dt>
                      <dd>
                        <Clock3 className="icon icon-sm" aria-hidden="true" />
                        <ul>
                          {hours.map((row) => (
                            <li key={row.weekday}>
                              <span>{DAYS[safeLocale][row.weekday] ?? row.weekday}</span>
                              <bdi dir="ltr">
                                {row.closed || row.startMinute == null || row.endMinute == null
                                  ? ar
                                    ? 'مغلق'
                                    : 'Closed'
                                  : `${clock(row.startMinute)}–${clock(row.endMinute)}`}
                              </bdi>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
              {doc.closeLabel.trim() ? (
                <a className="btn btn-outline" href={closeHref}>
                  {doc.closeLabel}
                </a>
              ) : null}
              {whatsapp && doc.closeWhatsappLabel.trim() ? (
                <a className="btn btn-gold" href={whatsapp} target="_blank" rel="noopener noreferrer">
                  {doc.closeWhatsappLabel}
                </a>
              ) : null}
            </aside>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
