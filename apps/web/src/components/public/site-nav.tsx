'use client';

import { Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Activity,
  Award,
  BatteryCharging,
  Boxes,
  Briefcase,
  Cable,
  ChevronDown,
  HardDrive,
  Laptop,
  Images,
  Info,
  Layers,
  Mail,
  Menu,
  Phone,
  Plug,
  Router,
  Search,
  Server,
  Shield,
  Video,
  Wifi,
  X,
  type LucideIcon,
} from 'lucide-react';

export type PublicNavItem = {
  id: string;
  href: string;
  label: string;
  children: { id: string; href: string; label: string }[];
};

export function isCategoryHref(href: string) {
  return href.includes('category=');
}

export function pageNavItems(items: PublicNavItem[]): PublicNavItem[] {
  return items.flatMap((item) => {
    if (isCategoryHref(item.href)) return [];
    const children = item.children.filter((child) => !isCategoryHref(child.href));
    if (item.children.length > 0 && children.length === 0) return [];
    return [{ ...item, children }];
  });
}

export function navIcon(href: string, label: string): LucideIcon {
  const key = `${href} ${label}`.toLowerCase();
  if (/ups-cards|management|كروت الإدارة/.test(key)) return HardDrive;
  if (/camera|recorder|كامير|تسجيل/.test(key)) return Video;
  if (/laptop|حاسوب|gaming|ألعاب/.test(key)) return Laptop;
  if (/battery|ups|pdu|power|طاق|بطار/.test(key)) return BatteryCharging;
  if (/rack|ركّ|رفوف/.test(key)) return Server;
  if (/wifi|wi-fi|واي|mesh|متداخل/.test(key)) return Wifi;
  if (/switch|سويتش|sfp|poe|adapter|كروت/.test(key)) return Server;
  if (/router|راوتر/.test(key)) return Router;
  if (/fiber|optic|ألياف/.test(key)) return Activity;
  if (/cabl|copper|كابل|patch|jack|faceplate|panel|مآخذ|لوحات/.test(key)) return Cable;
  if (/plug|outlet|electric|كهرب/.test(key)) return Plug;
  if (/card|كروت الإدارة/.test(key)) return HardDrive;
  if (/secur|firewall|حماية|جدار/.test(key)) return Shield;
  if (/voice|voip|phone|telephony|sound|اتصال|صوت/.test(key)) return Phone;
  if (/network|شبك/.test(key)) return Wifi;
  if (/privacy|خصوص/.test(key)) return Shield;
  if (/gallery|album|معرض/.test(key)) return Images;
  if (/service|خدم/.test(key)) return Briefcase;
  if (/project|مشروع/.test(key)) return Layers;
  if (/previous|سابق/.test(key)) return Award;
  if (/about|company|نحن|شركة/.test(key)) return Info;
  if (/contact|اتصل/.test(key)) return Mail;
  if (/product|منتج/.test(key)) return Boxes;
  return Layers;
}

export function SiteNav(props: {
  locale: 'ar' | 'en';
  items: PublicNavItem[];
  logoUrl?: string | null;
  phone: { href: string; value: string } | null;
  menuLabel: string;
  closeLabel: string;
  languageLabel: string;
  searchLabel: string;
  callLabel: string;
}) {
  return (
    <Suspense fallback={<SiteNavView {...props} search="" />}>
      <SiteNavSearch {...props} />
    </Suspense>
  );
}

function SiteNavSearch(props: {
  locale: 'ar' | 'en';
  items: PublicNavItem[];
  logoUrl?: string | null;
  phone: { href: string; value: string } | null;
  menuLabel: string;
  closeLabel: string;
  languageLabel: string;
  searchLabel: string;
  callLabel: string;
}) {
  const search = useSearchParams().toString();
  return <SiteNavView {...props} search={search} />;
}

function SiteNavView({
  locale,
  items,
  phone,
  menuLabel,
  closeLabel,
  languageLabel,
  searchLabel,
  callLabel,
  search,
}: {
  locale: 'ar' | 'en';
  items: PublicNavItem[];
  logoUrl?: string | null;
  phone: { href: string; value: string } | null;
  menuLabel: string;
  closeLabel: string;
  languageLabel: string;
  searchLabel: string;
  callLabel: string;
  search: string;
}) {
  const pathname = usePathname() || `/${locale}`;
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const queryRef = useRef<HTMLInputElement>(null);
  const menuOpen = useRef(false);
  menuOpen.current = open;
  const rest = `${pathname.replace(/^\/(ar|en)/, '')}${search ? `?${search}` : ''}`;
  const pages = pageNavItems(items);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      setFind(false);
      setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let scrolled = window.scrollY > 8;
    let condensed = false;
    root.dataset.headerScrolled = scrolled ? 'true' : 'false';
    root.dataset.headerCondensed = 'false';
    const onScroll = () => {
      if (menuOpen.current || document.body.style.overflow === 'hidden') return;
      const y = window.scrollY;
      const delta = y - last;
      last = y;
      const nextScrolled = y > 8;
      let nextCondensed = condensed;
      if (y < 120) nextCondensed = false;
      else if (delta > 2) nextCondensed = true;
      else if (delta < -2) nextCondensed = false;
      if (nextScrolled !== scrolled) {
        scrolled = nextScrolled;
        root.dataset.headerScrolled = scrolled ? 'true' : 'false';
      }
      if (nextCondensed !== condensed) {
        condensed = nextCondensed;
        root.dataset.headerCondensed = condensed ? 'true' : 'false';
        if (condensed) setOpenId(null);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      delete root.dataset.headerScrolled;
      delete root.dataset.headerCondensed;
    };
  }, []);

  useEffect(() => {
    if (!openId) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      const menu = document.querySelector(`[data-drop="${openId}"]`);
      if (target instanceof Node && menu?.contains(target)) return;
      setOpenId(null);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [openId]);

  function active(href: string) {
    const [pathPart = '/', queryPart] = href.split('?');
    const path = `/${locale}${pathPart === '/' ? '' : pathPart}`;
    const current = new URLSearchParams(search);
    if (queryPart) {
      if (pathname !== path) return false;
      const wanted = new URLSearchParams(queryPart);
      for (const [key, value] of wanted) {
        if (current.get(key) !== value) return false;
      }
      return true;
    }
    if (pathname === path) return true;
    return pathPart !== '/' && pathname.startsWith(`${path}/`);
  }

  function hrefOf(href: string) {
    const [pathPart = '/', queryPart] = href.split('?');
    const path = `/${locale}${pathPart === '/' ? '' : pathPart}`;
    return queryPart ? `${path}?${queryPart}` : path;
  }

  function searchForm(className: string, field?: RefObject<HTMLInputElement | null>) {
    return (
      <form className={className} action={`/${locale}/products`} method="get" role="search">
        <Search className="icon" aria-hidden="true" />
        <input ref={field} name="q" type="search" placeholder={searchLabel} aria-label={searchLabel} />
        <button type="submit">{locale === 'ar' ? 'بحث' : 'Search'}</button>
      </form>
    );
  }

  function hotline(className: string) {
    if (!phone) return null;
    return (
      <a className={className} href={phone.href}>
        <Phone className="icon" aria-hidden="true" />
        <span className="sr-only">{callLabel}</span>
        <bdi>{phone.value}</bdi>
      </a>
    );
  }

  function menuPanel(item: PublicNavItem) {
    return (
      <div className="nav-menu" role="menu">
        {item.children.map((child) => {
          const Icon = navIcon(child.href, child.label);
          return (
            <a key={child.id} role="menuitem" className={active(child.href) ? 'is-active' : undefined} href={hrefOf(child.href)} aria-current={active(child.href) ? 'page' : undefined}>
              <Icon className="nav-glyph" aria-hidden="true" />
              {child.label}
            </a>
          );
        })}
      </div>
    );
  }

  function pageLink(item: PublicNavItem) {
    const Icon = navIcon(item.href, item.label);
    const itemActive = active(item.href) || item.children.some((child) => active(child.href));
    if (item.children.length === 0) {
      return (
        <a key={item.id} className={`nav-page${itemActive ? ' is-active' : ''}`} href={hrefOf(item.href)} aria-current={itemActive ? 'page' : undefined}>
          <Icon className="nav-glyph" aria-hidden="true" />
          {item.label}
        </a>
      );
    }
    return (
      <div key={item.id} className={`nav-drop${openId === item.id ? ' is-open' : ''}`} data-drop={item.id}>
        <div className={`nav-page-row${itemActive ? ' is-active' : ''}`}>
          <a className={`nav-page${active(item.href) ? ' is-active' : ''}`} href={hrefOf(item.href)} aria-current={active(item.href) ? 'page' : undefined}>
            <Icon className="nav-glyph" aria-hidden="true" />
            {item.label}
          </a>
          <button
            className="nav-caret"
            type="button"
            aria-expanded={openId === item.id}
            aria-haspopup="menu"
            aria-label={item.label}
            onClick={() => setOpenId((current) => (current === item.id ? null : item.id))}
          >
            <ChevronDown className="icon icon-sm" aria-hidden="true" />
          </button>
        </div>
        {menuPanel(item)}
      </div>
    );
  }

  function openSearch() {
    setFind(true);
    window.setTimeout(() => queryRef.current?.focus(), 0);
  }

  return (
    <>
      <div className={`nav-bar${find ? ' is-finding' : ''}`}>
        <button className="icon-btn mobile-toggle" type="button" aria-expanded={open} aria-label={menuLabel} onClick={() => { setFind(false); setOpen(true); }}>
          <Menu className="icon" aria-hidden="true" />
        </button>
        <a href={`/${locale}`} className="brand-link" aria-label="ALSAKR">
          <img src="/brand/logo.webp" alt="ALSAKR" />
        </a>
        <nav className="nav-pages" aria-label={menuLabel}>
          {pages.map((item) => pageLink(item))}
        </nav>
        {searchForm('nav-search', queryRef)}
        <button
          className="icon-btn nav-find"
          type="button"
          aria-expanded={find}
          aria-label={searchLabel}
          onClick={() => (find ? setFind(false) : openSearch())}
        >
          {find ? <X className="icon" aria-hidden="true" /> : <Search className="icon" aria-hidden="true" />}
        </button>
        {hotline('nav-hotline')}
        <div className="lang-switch" role="group" aria-label={languageLabel}>
          <a href={`/ar${rest}`} hrefLang="ar" lang="ar" className={locale === 'ar' ? 'is-active' : undefined} aria-current={locale === 'ar' ? 'true' : undefined}>ع</a>
          <span aria-hidden="true" />
          <a href={`/en${rest}`} hrefLang="en" lang="en" className={locale === 'en' ? 'is-active' : undefined} aria-current={locale === 'en' ? 'true' : undefined}>EN</a>
        </div>
      </div>
      {open
        ? createPortal(
            <>
              <button className="drawer-backdrop" type="button" aria-label={closeLabel} onClick={() => setOpen(false)} />
              <div className="drawer" role="dialog" aria-modal="true" aria-label={menuLabel}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <img className="drawer-logo" src="/brand/logo.webp" alt="ALSAKR" />
                  <button className="icon-btn" type="button" aria-label={closeLabel} onClick={() => setOpen(false)}>
                    <X className="icon" aria-hidden="true" />
                  </button>
                </div>
                {searchForm('nav-search')}
                <nav>
                  {pages.map((item) => {
                    const Icon = navIcon(item.href, item.label);
                    return (
                      <div key={item.id}>
                        <a className={`nav-link${active(item.href) ? ' is-active' : ''}`} href={hrefOf(item.href)} onClick={() => setOpen(false)}>
                          <Icon className="nav-glyph" aria-hidden="true" />
                          {item.label}
                        </a>
                        {item.children.map((child) => {
                          const ChildIcon = navIcon(child.href, child.label);
                          return (
                            <a key={child.id} className={`nav-link is-child${active(child.href) ? ' is-active' : ''}`} href={hrefOf(child.href)} onClick={() => setOpen(false)}>
                              <ChildIcon className="nav-glyph" aria-hidden="true" />
                              {child.label}
                            </a>
                          );
                        })}
                      </div>
                    );
                  })}
                </nav>
                {hotline('nav-hotline')}
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
