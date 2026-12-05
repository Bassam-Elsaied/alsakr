import type { Metadata } from 'next';
import { Clock3, Mail, MapPin, MessageCircle, Phone, Share2 } from 'lucide-react';
import { cmsMetadata } from '@/components/public/cms-page';
import { ContactForm } from '@/components/public/contact-form';
import { apiGet, type Settings } from '@/lib/api';
import { socialLabel, whatsappHref } from '@/lib/social';
import { isAboutPath, parseContactPage, safeAboutPath } from '@alsakr/contracts';
import { notFound } from 'next/navigation';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return cmsMetadata(locale === 'en' ? 'en' : 'ar', 'contact', '/contact');
}

const DAYS = {
  ar: ['', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'],
  en: ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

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

function mapEmbed(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.replace(/^www\./, '');
    const google = host === 'google.com' || host.endsWith('.google.com');
    const osm = host === 'openstreetmap.org' && parsed.pathname.includes('/export/embed');
    if ((google && parsed.pathname.includes('/embed')) || osm) return parsed.toString();
  } catch {
    return '';
  }
  return '';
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

function withLocale(locale: string, href: string) {
  const path = safeAboutPath(href, '/').replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
  return `/${locale}${path.startsWith('/') ? path : `/${path}`}`;
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const ar = safeLocale === 'ar';
  const [page, settings] = await Promise.all([
    apiGet<{ title: string; body: string }>(`/public/pages/contact?locale=${safeLocale}`),
    apiGet<Settings>(`/public/settings?locale=${safeLocale}`).catch(() => null),
  ]);
  if (!page) notFound();

  const doc = parseContactPage(page.body, safeLocale);
  const channels = settings?.channels ?? [];
  const hours = settings?.hours ?? [];
  const socials = (settings?.socialLinks ?? []).flatMap((item) => {
    const href = httpUrl(item.url);
    return href ? [{ ...item, href }] : [];
  });
  const mapUrl = settings?.mapUrl ? httpUrl(settings.mapUrl) : '';
  const embed = mapUrl ? mapEmbed(mapUrl) : '';
  const body = doc.lead.trim();
  const steps = doc.steps.map((item) => item.trim()).filter(Boolean);
  const afterLinks = doc.links.filter((item) => item.label.trim() && isAboutPath(item.href));
  const showAfter = doc.showAfter && Boolean(doc.afterTitle.trim() || steps.length || afterLinks.length);

  const showSide = showAfter || channels.length > 0 || socials.length > 0 || Boolean(mapUrl) || hours.length > 0;

  return (
    <article className="contact-page">
      <header className="contact-hero">
        <div className="container-page">
          <nav className="about-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href={`/${safeLocale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
            <span />
            <strong>{page.title}</strong>
          </nav>
          <p className="about-kicker">
            <span />
            {ar ? 'تواصل' : 'Contact'}
          </p>
          <h1>{page.title}</h1>
          {body ? (
            /<[a-z][\s\S]*>/i.test(body) ? (
              <div className="contact-lead prose" dangerouslySetInnerHTML={{ __html: body }} />
            ) : (
              <p className="contact-lead">{body}</p>
            )
          ) : null}
        </div>
      </header>

      <div className="container-page contact-layout">
        {settings?.leaveMessageEnabled === false ? (
          <section className="contact-card">
            <h2>{ar ? 'الرسائل متوقفة' : 'Messages are paused'}</h2>
            <p>
              {settings.offlineMessage ||
                (ar
                  ? 'لا يمكن إرسال رسالة من هذه الصفحة حاليًا.'
                  : 'A message cannot be sent from this page right now.')}
            </p>
          </section>
        ) : (
          <ContactForm locale={safeLocale} />
        )}

        {showSide ? <aside className="contact-side">
          {showAfter ? (
          <section className="contact-panel">
            {doc.afterTitle.trim() ? <h2>{doc.afterTitle}</h2> : null}
            {steps.length ? (
            <ol className="contact-steps">
              {steps.map((step, index) => (
                <li key={`${index}-${step}`}>
                  <span>{index + 1}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            ) : null}
            {afterLinks.length ? (
            <div className="contact-links">
              {afterLinks.map((item) => (
                <a key={`${item.href}-${item.label}`} className="btn btn-outline" href={withLocale(safeLocale, item.href)}>
                  {item.label}
                </a>
              ))}
            </div>
            ) : null}
          </section>
          ) : null}

          {channels.length || socials.length || mapUrl ? (
            <section className="contact-panel">
              <h2>{ar ? 'وسائل مباشرة' : 'Direct channels'}</h2>
              {channels.length ? (
                <div className="contact-channels">
                  {channels.map((channel) => {
                    const Icon = iconFor(channel.kind);
                    const href = channelHref(channel.kind, channel.value);
                    const content = (
                      <>
                        <Icon className="icon" aria-hidden="true" />
                        <small>{channelLabel(channel.kind, safeLocale)}</small>
                        <strong>
                          <bdi dir="ltr">{channel.value}</bdi>
                        </strong>
                      </>
                    );
                    return href ? (
                      <a
                        key={`${channel.kind}-${channel.value}`}
                        className="contact-channel"
                        href={href}
                        {...(/^https?:\/\//i.test(href)
                          ? { target: '_blank', rel: 'noopener noreferrer' }
                          : {})}
                      >
                        {content}
                      </a>
                    ) : (
                      <p key={`${channel.kind}-${channel.value}`} className="contact-channel">
                        {content}
                      </p>
                    );
                  })}
                </div>
              ) : null}
              {socials.length ? (
                <div className="contact-links">
                  {socials.map((item) => (
                    <a
                      key={`${item.network}-${item.href}`}
                      className="btn btn-outline"
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {socialLabel(item.network, safeLocale)}
                    </a>
                  ))}
                </div>
              ) : null}
              {embed ? (
                <div className="contact-map">
                  <iframe
                    src={embed}
                    title={ar ? 'الخريطة' : 'Map'}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              ) : mapUrl ? (
                <div className="contact-links">
                  <a
                    className="btn btn-outline"
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin className="icon" aria-hidden="true" />
                    {ar ? 'افتح الخريطة' : 'Open the map'}
                  </a>
                </div>
              ) : null}
            </section>
          ) : null}

          {hours.length ? (
            <section className="contact-panel">
              <h2>{ar ? 'أوقات العمل' : 'Hours'}</h2>
              <ul className="contact-hours">
                {hours.map((row) => (
                  <li key={row.weekday}>
                    <span>
                      <Clock3 className="icon icon-sm" aria-hidden="true" />
                      {DAYS[safeLocale][row.weekday] ?? row.weekday}
                    </span>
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
            </section>
          ) : null}
        </aside> : null}
      </div>
    </article>
  );
}
