import { getTranslations } from 'next-intl/server';
import { apiGet, type Settings } from '@/lib/api';
import { FOOTER_MOCK } from '@/lib/footer-mock';
import { isPresetNetwork, socialLabel } from '@/lib/social';
import { ChatWidget } from '@/components/chat/chat-widget';
import { SocialMark } from '@/components/public/social-mark';
import { PageMotion } from '@/components/public/page-motion';
import { SiteNav, type PublicNavItem } from '@/components/public/site-nav';

function channelHref(kind: string, value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  if (kind.toLowerCase().includes('mail') || value.includes('@')) return `mailto:${value}`;
  if (/phone|tel|whatsapp/i.test(kind)) return `tel:${value.replace(/\s/g, '')}`;
  return undefined;
}

function externalLink(href?: string) {
  if (href && /^https?:\/\//i.test(href)) return { target: '_blank', rel: 'noopener noreferrer' } as const;
  return {};
}

export async function SiteHeader({ locale, settings }: { locale: 'ar' | 'en'; settings: Settings | null }) {
  const t = await getTranslations('nav');
  const fallback: PublicNavItem[] = [
    { id: 'about', href: '/about', label: t('about'), children: [] },
    { id: 'products', href: '/products', label: t('products'), children: [] },
    { id: 'services', href: '/services', label: t('services'), children: [] },
    { id: 'projects', href: '/projects', label: t('projects'), children: [] },
    { id: 'gallery', href: '/gallery', label: t('gallery'), children: [] },
    { id: 'contact', href: '/contact', label: t('contact'), children: [] },
  ];
  const channels = settings?.channels ?? [];
  const phone = channels.find((item) => item.kind === 'phone') ?? channels.find((item) => item.kind === 'whatsapp');
  const phoneHref = phone ? channelHref(phone.kind, phone.value) : undefined;
  return (
    <header className="site-header">
      <div className="container-page nav-shell">
        <SiteNav
          locale={locale}
          items={settings?.navigation ?? fallback}
          logoUrl={settings?.logoUrl}
          phone={phone && phoneHref ? { href: phoneHref, value: phone.value } : null}
          menuLabel={t('menu')}
          closeLabel={t('close')}
          languageLabel={t('language')}
          searchLabel={t('search')}
          callLabel={t('call')}
        />
      </div>
    </header>
  );
}

export async function SiteFooter({ locale, settings }: { locale: 'ar' | 'en'; settings: Settings | null }) {
  const t = await getTranslations('nav');
  const ar = locale === 'ar';
  const channels = settings?.channels ?? [];
  const phone = channels.find((channel) => channel.kind === 'phone')?.value || FOOTER_MOCK.phone;
  const email = channels.find((channel) => channel.kind === 'email')?.value || FOOTER_MOCK.email;
  const phoneHref = channelHref('phone', phone);
  const emailHref = channelHref('email', email);
  const socials = (settings?.socialLinks ?? []).filter((link) => link.url);
  const categories = await apiGet<FooterCategory[]>(`/public/categories?locale=${locale}`).catch(() => null);
  const columns = footerColumns(locale, settings?.navigation ?? [], categories ?? [], t);
  const name = settings?.companyName || (ar ? 'الصقر' : 'ALSAKR');
  const logo = settings?.logoUrl || '/brand/logo.webp';
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container-page">
        <div className="footer-main">
          <div className="footer-brand">
            <a href={`/${locale}`} className="footer-logo" aria-label={name}>
              <img src={logo} alt="" />
            </a>
            {settings?.footerNote ? <p className="footer-note">{settings.footerNote}</p> : null}
            <div className="footer-reach">
              {phoneHref ? <a className="footer-phone" href={phoneHref}><bdi dir="ltr">{phone}</bdi></a> : <p className="footer-phone"><bdi dir="ltr">{phone}</bdi></p>}
              {emailHref ? <a className="footer-mail" href={emailHref}><bdi dir="ltr">{email}</bdi></a> : <p className="footer-mail"><bdi dir="ltr">{email}</bdi></p>}
            </div>
            {socials.length ? (
              <ul className="footer-social">
                {socials.map((link) => {
                  const label = socialLabel(link.network, locale);
                  return (
                    <li key={`${link.network}-${link.url}`}>
                      <a href={link.url} aria-label={label} title={label} {...externalLink(link.url)}>
                        <SocialMark network={link.network} />
                        {isPresetNetwork(link.network) ? null : <span>{label}</span>}
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
          <div className="footer-navs">
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <h2>{column.title}</h2>
                <ul className="footer-links">
                  {column.links.map((link) => (
                    <li key={`${column.title}-${link.href}-${link.label}`}>
                      <a href={localeHref(locale, link.href)}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
      </div>
      <div className="footer-bar">
        <div className="container-page footer-bar-inner">
          <p><span dir="ltr">© {year}</span> <strong>{name}</strong> — {ar ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <div className="footer-legal">
            <a href={`/${locale}/privacy`}>{t('privacy')}</a>
            <a href={`/${locale}/contact`}>{t('contact')}</a>
            <p>
              {ar ? 'تصميم وتطوير' : 'Made by'}{' '}
              <a className="footer-credit" href="https://ens.eg/ar" target="_blank" rel="noopener noreferrer">ens.eg</a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

type FooterCategory = { parentId?: string | null; slug: string; name: string };

function footerColumns(
  locale: 'ar' | 'en',
  navigation: NonNullable<Settings['navigation']>,
  categories: FooterCategory[],
  labels: (key: string) => string,
) {
  const pages = navigation.flatMap((item) => [
    ...(item.href.includes('category=') ? [] : [{ href: item.href, label: item.label }]),
    ...item.children.filter((child) => !child.href.includes('category=')).map((child) => ({ href: child.href, label: child.label })),
  ]);
  const pageLink = (href: string, label: string) => {
    const path = href.split('?')[0] || '/';
    return pages.filter((item) => (item.href.split('?')[0] || '/') === path).at(-1) ?? { href, label };
  };
  const products = categories.filter((item) => !item.parentId && item.slug).slice(0, 6);
  const companyLinks = [
    pageLink('/about', labels('about')),
    pageLink('/services', labels('services')),
    pageLink('/projects', labels('projects')),
    pageLink('/previous-work', labels('previous')),
    pageLink('/gallery', labels('gallery')),
  ];
  return [
    {
      title: locale === 'ar' ? 'المنتجات' : 'Products',
      links: products.length
        ? products.map((item) => ({ href: `/products?category=${encodeURIComponent(item.slug)}`, label: item.name }))
        : [{ href: '/products', label: labels('products') }],
    },
    { title: locale === 'ar' ? 'الشركة' : 'Company', links: companyLinks },
    {
      title: locale === 'ar' ? 'روابط سريعة' : 'Quick links',
      links: [
        { href: '/', label: labels('home') },
        { href: '/services', label: labels('services') },
        { href: '/projects', label: labels('projects') },
        { href: '/gallery', label: labels('gallery') },
        { href: '/contact', label: labels('contact') },
        { href: '/privacy', label: labels('privacy') },
      ],
    },
  ];
}

function localeHref(locale: 'ar' | 'en', href: string) {
  if (/^https?:\/\//i.test(href)) return href;
  const [path, query] = href.split('?');
  const localized = path === '/' ? `/${locale}` : `/${locale}${path.startsWith('/') ? path : `/${path}`}`;
  return query ? `${localized}?${query}` : localized;
}

export function PublicShell({
  locale,
  settings,
  children,
}: {
  locale: 'ar' | 'en';
  settings: Settings | null;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader locale={locale} settings={settings} />
      <main>
        <PageMotion>{children}</PageMotion>
      </main>
      <SiteFooter locale={locale} settings={settings} />
      <ChatWidget locale={locale} settings={settings} />
    </>
  );
}
