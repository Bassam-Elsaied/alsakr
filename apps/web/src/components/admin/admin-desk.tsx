'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import {
  Briefcase,
  FileText,
  FolderKanban,
  Home,
  ExternalLink,
  Images,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessagesSquare,
  Package,
  PanelLeft,
  PanelTop,
  Plus,
  ScrollText,
  Search,
  Send,
  Trash2,
  X,
  Settings,
  Tags,
  Users,
} from 'lucide-react';
import { staffFetch, StaffApiError } from '@/lib/staff-api';
import { canonicalNetwork, isPresetNetwork, normalizeSocialUrl, SOCIAL_NETWORKS } from '@/lib/social';
import { CatalogDesk } from '@/components/admin/catalog-desk';
import { CategoriesDesk } from '@/components/admin/categories-desk';
import { NavigationDesk } from '@/components/admin/navigation-desk';
import { HomeDesk } from '@/components/admin/home-editor';
import { PagesDesk } from '@/components/admin/pages-editor';
import { ToastHost, toast } from '@/components/admin/toast';
import { BrandMark } from '@/components/public/brand-mark';

type Locale = 'ar' | 'en';
type Section =
  | 'overview'
  | 'pages'
  | 'navigation'
  | 'home'
  | 'categories'
  | 'products'
  | 'services'
  | 'projects'
  | 'albums'
  | 'contacts'
  | 'chat'
  | 'settings'
  | 'users'
  | 'audit';

const GROUPS: { ar: string; en: string; items: { id: Section; ar: string; en: string; icon: typeof Home }[] }[] = [
  {
    ar: 'المحتوى',
    en: 'Content',
    items: [
      { id: 'overview', ar: 'نظرة عامة', en: 'Overview', icon: LayoutDashboard },
      { id: 'home', ar: 'الصفحة الرئيسية', en: 'Homepage', icon: Home },
      { id: 'pages', ar: 'الصفحات', en: 'Pages', icon: FileText },
      { id: 'navigation', ar: 'شريط التنقل', en: 'Navigation', icon: PanelTop },
    ],
  },
  {
    ar: 'الكتالوج',
    en: 'Catalog',
    items: [
      { id: 'categories', ar: 'التصنيفات', en: 'Categories', icon: Tags },
      { id: 'products', ar: 'المنتجات', en: 'Products', icon: Package },
      { id: 'services', ar: 'الخدمات', en: 'Services', icon: Briefcase },
      { id: 'projects', ar: 'المشروعات', en: 'Projects', icon: FolderKanban },
      { id: 'albums', ar: 'المعرض', en: 'Gallery', icon: Images },
    ],
  },
  {
    ar: 'التواصل',
    en: 'Communication',
    items: [
      { id: 'contacts', ar: 'الرسائل', en: 'Messages', icon: Mail },
      { id: 'chat', ar: 'المحادثات', en: 'Live chat', icon: MessagesSquare },
    ],
  },
  {
    ar: 'النظام',
    en: 'System',
    items: [
      { id: 'settings', ar: 'الإعدادات', en: 'Settings', icon: Settings },
      { id: 'users', ar: 'المستخدمون', en: 'Users', icon: Users },
      { id: 'audit', ar: 'السجل', en: 'Audit', icon: ScrollText },
    ],
  },
];
const NAV = GROUPS.flatMap((group) => group.items);

const ABOUT: Partial<Record<Section, [string, string]>> = {
  overview: ['كل ما هو منشور على الموقع، ومن تواصل معكم.', 'Everything published on the site, and who has been in touch.'],
  home: ['الهيرو والأقسام الظاهرة في أول صفحة.', 'The hero and the sections on the first page.'],
  pages: ['الصفحات الثابتة التي تُفتح من الموقع.', 'The fixed pages linked from the site.'],
  navigation: ['روابط الصفحات في رأس الموقع، بجانب البحث.', 'The page links in the header, beside search.'],
  categories: ['أقسام المتجر. القسم الرئيسي يجمع الأقسام الفرعية الظاهرة في صفحة المنتجات.', 'Shop sections. A top-level section groups the subcategories on the products page.'],
  products: ['المنتجات المعروضة وأسعارها.', 'Products on the site, and their prices.'],
  services: ['الخدمات الظاهرة في الموقع.', 'Services shown on the site.'],
  projects: ['المشروعات والأعمال السابقة.', 'Projects and previous work.'],
  albums: ['صور المعرض.', 'Gallery albums.'],
  contacts: ['الرسائل الواردة من نموذج التواصل.', 'Messages sent through the contact form.'],
  chat: ['المحادثات المفتوحة مع الزوار.', 'Open conversations with visitors.'],
  settings: ['الاسم والشعار ووسائل التواصل.', 'Name, logo, and contact channels.'],
  users: ['حسابات الموظفين وصلاحياتهم.', 'Staff accounts and what they can do.'],
  audit: ['ما تغيّر في لوحة الإدارة.', 'What changed in the dashboard.'],
};

function DeskHead({
  kicker = 'ALSAKR',
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="desk-page-head">
      <div className="desk-page-copy">
        <p className="desk-eyebrow">{kicker}</p>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="desk-page-actions">{actions}</div> : null}
    </header>
  );
}

export function AdminDesk({ locale, section }: { locale: Locale; section: Section }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [name, setName] = useState('');
  const [availability, setAvailability] = useState<'AVAILABLE' | 'AWAY' | 'OFFLINE'>('AVAILABLE');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [compact, setCompact] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setCompact(localStorage.getItem('alsakr.admin.navCollapsed') === '1');
  }, []);

  function toggleCompact() {
    setCompact((current) => {
      const next = !current;
      localStorage.setItem('alsakr.admin.navCollapsed', next ? '1' : '0');
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    staffFetch<{ displayName: string; availabilityPreference?: 'AVAILABLE' | 'AWAY' | 'OFFLINE'; permissions?: string[] }>('/auth/me')
      .then((profile) => {
        if (active) {
          setName(profile.displayName);
          if (profile.availabilityPreference) setAvailability(profile.availabilityPreference);
          setPermissions(profile.permissions ?? []);
          setReady(true);
        }
      })
      .catch(() => router.replace(`/${locale}/admin/login`));
    const origin = process.env.NEXT_PUBLIC_REALTIME_ORIGIN ?? '';
    const socket = io(`${origin}/staff`, { path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'] });
    return () => {
      active = false;
      socket.disconnect();
    };
  }, [locale, router]);

  async function logout() {
    await staffFetch('/auth/logout', { method: 'POST' });
    router.replace(`/${locale}/admin/login`);
  }

  if (!ready) {
    return (
      <main className="admin-boot">
        <div className="skeleton-card" style={{ height: '5.5rem' }} />
        <div className="desk-cards">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      </main>
    );
  }

  const ar = locale === 'ar';
  return (
    <div className={`admin-shell${compact ? ' is-compact' : ''}${navOpen ? ' is-nav-open' : ''}`}>
      <div className="admin-mobile-bar">
        <button className="admin-icon-btn" type="button" aria-expanded={navOpen} aria-label={ar ? 'القائمة' : 'Toggle navigation'} onClick={() => setNavOpen((open) => !open)}>
          <Menu className="icon" aria-hidden="true" />
        </button>
        <a href={`/${locale}/admin`} aria-label="ALSAKR">
          <BrandMark variant="light" className="admin-mobile-logo" />
        </a>
      </div>
      {navOpen ? <button className="admin-backdrop" type="button" aria-label={ar ? 'إغلاق' : 'Close'} onClick={() => setNavOpen(false)} /> : null}
      <aside className="admin-side">
        <div className="admin-brand">
          <a href={`/${locale}/admin`} className="admin-logo-link" aria-label="ALSAKR" onClick={() => setNavOpen(false)}>
            <BrandMark variant="light" className="brand-full" />
            <BrandMark variant="gold" className="brand-icon" alt="" />
          </a>
          <button className="admin-icon-btn admin-collapse" type="button" aria-pressed={compact} aria-label={compact ? (ar ? 'توسيع القائمة' : 'Expand menu') : (ar ? 'طي القائمة' : 'Collapse menu')} title={compact ? (ar ? 'توسيع القائمة' : 'Expand menu') : (ar ? 'طي القائمة' : 'Collapse menu')} onClick={toggleCompact}>
            <PanelLeft className="icon" aria-hidden="true" />
          </button>
        </div>
        <nav className="admin-nav" aria-label={ar ? 'أقسام الإدارة' : 'Admin sections'}>
          {GROUPS.map((group) => {
            const lead = group.items.filter((item) => item.id === 'overview');
            const rest = group.items.filter((item) => item.id !== 'overview');
            const link = (item: (typeof group.items)[number]) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  href={`/${locale}/admin${item.id === 'overview' ? '' : `/${item.id}`}`}
                  className={`admin-link${section === item.id ? ' is-active' : ''}`}
                  title={ar ? item.ar : item.en}
                  aria-current={section === item.id ? 'page' : undefined}
                  onClick={() => setNavOpen(false)}
                >
                  <Icon className="icon" aria-hidden="true" />
                  <span className="nav-label">{ar ? item.ar : item.en}</span>
                </a>
              );
            };
            return (
              <div key={group.en}>
                {lead.map(link)}
                {rest.length ? <p className="admin-group">{ar ? group.ar : group.en}</p> : null}
                {rest.map(link)}
              </div>
            );
          })}
        </nav>
        <div className="admin-foot">
          <a className="admin-foot-link" href={`/${locale}`} target="_blank" rel="noreferrer">
            <ExternalLink className="icon" aria-hidden="true" />
            <span className="nav-label">{ar ? 'عرض الموقع' : 'View site'}</span>
          </a>
          <div className="admin-account">
            <p className="nav-label">{name}</p>
            <button className="admin-foot-link" type="button" onClick={() => void logout()}>
              <LogOut className="icon" aria-hidden="true" />
              <span className="nav-label">{ar ? 'خروج' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </aside>
      <div className="admin-side-spacer" aria-hidden="true" />
      <main className={`admin-main${section === 'chat' ? ' is-wide' : ''}`}>
        {section === 'overview' ? <Overview locale={locale} name={name} /> : null}
        {section === 'chat' ? <ChatInbox locale={locale} initialAvailability={availability} canReply={permissions.includes('chat.reply')} canAssign={permissions.includes('chat.assign')} /> : null}
        {section === 'contacts' ? <ContactsDesk locale={locale} /> : null}
        {section === 'navigation' ? <NavigationDesk locale={locale} /> : null}
        {section === 'settings' ? <SettingsDesk locale={locale} /> : null}
        {section === 'users' ? <UsersDesk locale={locale} /> : null}
        {section === 'audit' ? <AuditDesk locale={locale} /> : null}
        {section === 'home' ? <HomeDesk locale={locale} /> : null}
        {section === 'pages' ? <PagesDesk locale={locale} /> : null}
        {section === 'categories' ? <CategoriesDesk locale={locale} /> : null}
        {section === 'products' || section === 'services' || section === 'projects' || section === 'albums' ? <CatalogDesk locale={locale} resource={section} /> : null}
      </main>
      <ToastHost />
    </div>
  );
}

type DeskMessage = { id: string; name: string; contactMethod?: string; subject: string; status: string };

function statusLabel(status: string, code: Locale) {
  const labels: Record<string, [string, string]> = {
    NEW: ['جديدة', 'New'],
    READ: ['مقروءة', 'Read'],
    ARCHIVED: ['مؤرشفة', 'Archived'],
    OPEN: ['مفتوحة', 'Open'],
    PUBLISHED: ['منشور', 'Published'],
    DRAFT: ['مسودة', 'Draft'],
  };
  const pair = labels[status];
  return pair ? pair[code === 'ar' ? 0 : 1] : status;
}

function Overview({ locale, name }: { locale: Locale; name: string }) {
  const [counts, setCounts] = useState<Partial<Record<Section, number | null>> | null>(null);
  const [fresh, setFresh] = useState(0);
  const [messages, setMessages] = useState<DeskMessage[] | null>(null);
  const ar = locale === 'ar';

  useEffect(() => {
    let active = true;
    async function load<T>(path: string): Promise<T | null> {
      try {
        return await staffFetch<T>(path);
      } catch {
        return null;
      }
    }
    void Promise.all([
      load<{ total: number }>('/admin/pages?page=1&pageSize=1'),
      load<{ total: number }>('/admin/categories?page=1&pageSize=1'),
      load<{ total: number }>('/admin/products?page=1&pageSize=1'),
      load<{ total: number }>('/admin/services?page=1&pageSize=1'),
      load<{ total: number }>('/admin/projects?page=1&pageSize=1'),
      load<{ total: number }>('/admin/albums?page=1&pageSize=1'),
      load<{ total: number; items: DeskMessage[] }>('/admin/contacts?page=1&pageSize=5'),
      load<{ total: number }>('/admin/contacts?page=1&pageSize=1&status=NEW'),
      load<{ id: string }[]>('/admin/chat/conversations?state=OPEN'),
    ]).then(([pages, categories, products, services, projects, albums, messagePage, freshPage, chats]) => {
      if (!active) return;
      setCounts({
        pages: pages?.total ?? null,
        categories: categories?.total ?? null,
        products: products?.total ?? null,
        services: services?.total ?? null,
        projects: projects?.total ?? null,
        albums: albums?.total ?? null,
        contacts: messagePage?.total ?? null,
        chat: chats ? chats.length : null,
      });
      setFresh(freshPage?.total ?? 0);
      setMessages(messagePage?.items ?? null);
    });
    return () => {
      active = false;
    };
  }, [locale]);

  const openChats = counts?.chat ?? 0;
  const waiting = (fresh ?? 0) > 0 || (openChats ?? 0) > 0;
  const quick = [
    { href: 'projects?new=1', ar: 'إضافة مشروع', en: 'Add a project' },
    { href: 'products', ar: 'إضافة منتج', en: 'Add a product' },
    { href: 'home', ar: 'تعديل الصفحة الرئيسية', en: 'Edit the homepage' },
  ];
  const boards = GROUPS.filter((group) => group.en !== 'System');

  return (
    <div className="desk-home">
      <DeskHead
        title={ar ? 'نظرة عامة' : 'Overview'}
        description={ar ? `كل ما هو منشور على الموقع، ومن تواصل مع ${name}.` : `Everything published on the site, and who has been in touch with ${name}.`}
        actions={fresh ? (
          <a className="btn btn-ink" href={`/${locale}/admin/contacts`}>
            {ar ? `${fresh} ${fresh === 1 ? 'رسالة جديدة' : 'رسائل جديدة'}` : `${fresh} new ${fresh === 1 ? 'message' : 'messages'}`}
          </a>
        ) : null}
      />

      <section className="desk-section" aria-label={ar ? 'بانتظارك' : 'Waiting on you'}>
        <h2 className="desk-eyebrow">{ar ? 'بانتظارك' : 'Waiting on you'}</h2>
        {!counts ? (
          <div className="skeleton-card" style={{ height: '3.2rem' }} />
        ) : !waiting ? (
          <p className="desk-dashed">{ar ? 'لا شيء معلّق. الرسائل مقروءة ولا محادثات مفتوحة.' : 'Nothing to deal with. Every message has been read and no chat is open.'}</p>
        ) : (
          <ul className="desk-chips">
            {fresh ? (
              <li>
                <a className="desk-chip is-hot" href={`/${locale}/admin/contacts`}>
                  {ar ? `${fresh} ${fresh === 1 ? 'رسالة غير مقروءة' : 'رسائل غير مقروءة'}` : `${fresh} unread ${fresh === 1 ? 'message' : 'messages'}`}
                </a>
              </li>
            ) : null}
            {openChats ? (
              <li>
                <a className="desk-chip" href={`/${locale}/admin/chat`}>
                  {ar ? `${openChats} ${openChats === 1 ? 'محادثة مفتوحة' : 'محادثات مفتوحة'}` : `${openChats} open ${openChats === 1 ? 'chat' : 'chats'}`}
                </a>
              </li>
            ) : null}
          </ul>
        )}
      </section>

      <section className="desk-section" aria-label={ar ? 'ابدأ شيئاً' : 'Start something'}>
        <h2 className="desk-eyebrow">{ar ? 'ابدأ شيئاً' : 'Start something'}</h2>
        <div className="desk-actions">
          {quick.map((action) => (
            <a key={action.href} className="btn btn-outline" href={`/${locale}/admin/${action.href}`}>
              {ar ? action.ar : action.en}
            </a>
          ))}
        </div>
      </section>

      <section className="desk-section" aria-label={ar ? 'أحدث الرسائل' : 'Recent messages'}>
        <div className="desk-section-head">
          <div>
            <h2>{ar ? 'أحدث الرسائل' : 'Recent messages'}</h2>
            <p>{counts?.contacts == null ? (ar ? 'صندوق التواصل' : 'Inbox') : (ar ? `${counts.contacts} رسالة في المجمل.` : `${counts.contacts} received in total.`)}</p>
          </div>
          <a className="text-link" href={`/${locale}/admin/contacts`}>{ar ? 'الكل ←' : 'See all →'}</a>
        </div>
        {messages === null ? (
          <p className="desk-dashed">{ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.'}</p>
        ) : messages.length === 0 ? (
          <p className="desk-dashed">{ar ? 'لا توجد رسائل بعد. تصل هنا عند استخدام نموذج التواصل.' : 'No messages yet. They arrive here when the contact form is used.'}</p>
        ) : (
          <ul className="desk-list">
            {messages.map((item) => (
              <li key={item.id}>
                <a href={`/${locale}/admin/contacts`}>
                  <span>
                    <strong>{item.subject}</strong>
                    <em>{item.name}{item.contactMethod ? <> · <bdi dir="ltr">{item.contactMethod}</bdi></> : null}</em>
                  </span>
                  <span className={item.status === 'NEW' ? 'pill pill-warn' : item.status === 'READ' ? 'pill pill-ok' : 'pill'}>{statusLabel(item.status, locale)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {boards.map((group) => (
        <section key={group.en} className="desk-section" aria-label={ar ? group.ar : group.en}>
          <h2 className="desk-eyebrow">{ar ? group.ar : group.en}</h2>
          <ul className="desk-cards">
            {group.items.filter((item) => item.id !== 'overview').map((item) => {
              const Icon = item.icon;
              const value = counts?.[item.id];
              return (
                <li key={item.id}>
                  <a className="desk-card" href={`/${locale}/admin/${item.id}`} title={ABOUT[item.id]?.[ar ? 0 : 1]}>
                    <p><Icon className="icon" aria-hidden="true" />{ar ? item.ar : item.en}</p>
                    <strong>{typeof value === 'number' ? value : ''}</strong>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DeskDialog({
  title,
  locale,
  onClose,
  wide,
  children,
}: {
  title: string;
  locale: Locale;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    dialogRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeRef.current();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="inbox-modal" onClick={() => closeRef.current()}>
      <div
        className={`inbox-dialog${wide ? ' is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="desk-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="desk-dialog-title">{title}</h2>
          <button className="icon-btn" type="button" aria-label={locale === 'ar' ? 'إغلاق' : 'Close'} onClick={() => closeRef.current()}>
            <X className="icon" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

type InboxMessage = { id: string; name: string; contactMethod: string; subject: string; status: string; body: string };

function contactHref(value: string) {
  const trimmed = value.trim();
  if (trimmed.includes('@')) return `mailto:${trimmed}`;
  const dial = trimmed.replace(/[^\d+]/g, '');
  return dial.replace(/\D/g, '').length >= 6 ? `tel:${dial}` : '';
}

const INBOX_PAGE_SIZE = 10;

function ContactsDesk({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [items, setItems] = useState<InboxMessage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const pages = Math.max(1, Math.ceil(total / INBOX_PAGE_SIZE));

  async function load(nextPage: number) {
    const payload = await staffFetch<{ items: InboxMessage[]; page: number; total: number }>(`/admin/contacts?page=${nextPage}&pageSize=${INBOX_PAGE_SIZE}`);
    setItems(payload.items);
    setPage(payload.page);
    setTotal(payload.total);
    setReady(true);
    if (!payload.items.some((item) => item.id === activeId)) setActiveId(null);
  }

  useEffect(() => {
    void load(1).catch(() => {
      setReady(true);
      toast(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.', 'err');
    });
  }, [locale]);
  useEffect(() => {
    if (!activeId) return;
    dialogRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setActiveId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeId]);
  async function update(id: string, status: string) {
    await staffFetch(`/admin/contacts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }
  function open(item: InboxMessage) {
    setActiveId(item.id);
    if (item.status !== 'NEW') return;
    setItems((current) => current.map((row) => (row.id === item.id ? { ...row, status: 'READ' } : row)));
    void update(item.id, 'READ').catch(() => {
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, status: 'NEW' } : row)));
    });
  }
  async function remove(item: InboxMessage) {
    try {
      await staffFetch(`/admin/contacts/${item.id}`, { method: 'DELETE' });
      if (activeId === item.id) setActiveId(null);
      toast(ar ? 'تم مسح الرسالة.' : 'Message deleted.');
      await load(items.length === 1 && page > 1 ? page - 1 : page);
    } catch {
      toast(ar ? 'تعذر مسح الرسالة.' : 'The message could not be deleted.', 'err');
    }
  }
  const active = items.find((item) => item.id === activeId) ?? null;
  const href = active ? contactHref(active.contactMethod) : '';
  return (
    <div className="desk-stack">
      <DeskHead kicker={locale === 'ar' ? 'التواصل' : 'Communication'} title={locale === 'ar' ? 'الرسائل' : 'Messages'} description={ABOUT.contacts?.[locale === 'ar' ? 0 : 1]} />
      {!ready ? null : total === 0 ? <p className="desk-dashed">{ar ? 'لا توجد رسائل.' : 'No messages.'}</p> : (
        <>
        <div className="admin-panel" style={{ overflowX: 'auto', marginTop: '1rem' }}>
          <table className="data-table inbox-table">
            <thead>
              <tr>
                <th>{ar ? 'الموضوع' : 'Subject'}</th>
                <th>{ar ? 'المرسل' : 'From'}</th>
                <th>{ar ? 'الهاتف أو البريد' : 'Phone or email'}</th>
                <th>{ar ? 'الحالة' : 'Status'}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className={item.id === activeId ? 'is-current' : undefined} tabIndex={0} onClick={() => open(item)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(item); } }}>
                  <td>{item.subject}</td>
                  <td>{item.name}</td>
                  <td><bdi dir="ltr">{item.contactMethod}</bdi></td>
                  <td><span className={item.status === 'READ' ? 'pill pill-ok' : 'pill pill-warn'}>{statusLabel(item.status, locale)}</span></td>
                  <td>
                    <button className="icon-btn" type="button" aria-label={ar ? 'مسح' : 'Delete'} title={ar ? 'مسح' : 'Delete'} onClick={(event) => { event.stopPropagation(); void remove(item); }} onKeyDown={(event) => event.stopPropagation()}>
                      <Trash2 className="icon" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="inbox-pager">
          <p>{ar ? `صفحة ${page} من ${pages} · ${total} ${total === 1 ? 'رسالة' : 'رسائل'}` : `Page ${page} of ${pages} · ${total} ${total === 1 ? 'message' : 'messages'}`}</p>
          <div>
            <button className="btn btn-outline" type="button" disabled={page <= 1} onClick={() => void load(page - 1).catch(() => toast(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.', 'err'))}>{ar ? 'السابق' : 'Previous'}</button>
            <button className="btn btn-outline" type="button" disabled={page >= pages} onClick={() => void load(page + 1).catch(() => toast(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.', 'err'))}>{ar ? 'التالي' : 'Next'}</button>
          </div>
        </div>
        </>
      )}
      {active ? (
        <div className="inbox-modal" onClick={() => setActiveId(null)}>
          <div className="inbox-dialog" role="dialog" aria-modal="true" aria-labelledby="inbox-title" tabIndex={-1} ref={dialogRef} dir={locale === 'ar' ? 'rtl' : 'ltr'} onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="inbox-title">{active.subject}</h2>
              <button className="icon-btn" type="button" aria-label={locale === 'ar' ? 'إغلاق' : 'Close'} onClick={() => setActiveId(null)}>
                <X className="icon" aria-hidden="true" />
              </button>
            </header>
            <p className="inbox-name">{active.name}</p>
            <p className="desk-method">
              <span>{locale === 'ar' ? 'الهاتف أو البريد' : 'Phone or email'}</span>
              {href ? <a href={href}><bdi dir="ltr">{active.contactMethod}</bdi></a> : <bdi dir="ltr">{active.contactMethod || (locale === 'ar' ? 'غير مذكور' : 'Not provided')}</bdi>}
            </p>
            <p className="inbox-body">{active.body}</p>
            <div className="inbox-actions">
              <span className={active.status === 'READ' ? 'pill pill-ok' : 'pill pill-warn'}>{statusLabel(active.status, locale)}</span>
              <button className="btn btn-outline" type="button" onClick={() => void remove(active)}>
                <Trash2 className="icon" aria-hidden="true" />
                {ar ? 'مسح' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type ChatLine = { id: string; body: string; sequence: number; authorType: string; createdAt?: string; clientMessageId?: string | null };
type ChatThread = { messages?: ChatLine[] };
type ConversationRow = {
  id: string;
  state: 'OPEN' | 'CLOSED' | string;
  locale: string;
  sourceUrl: string | null;
  productName: string | null;
  lastMessageAt: string | null;
  preview: string;
  previewAuthor: string | null;
  lastSequence: number;
  unread: number;
};
type Availability = 'AVAILABLE' | 'AWAY' | 'OFFLINE';

function messageList(payload: ChatThread | ChatLine[] | null | undefined): ChatLine[] {
  if (Array.isArray(payload)) return payload;
  return Array.isArray(payload?.messages) ? payload.messages : [];
}

function mergeLines(rows: ChatLine[], message: ChatLine): ChatLine[] {
  const index = rows.findIndex((item) => item.id === message.id || (message.clientMessageId && item.clientMessageId === message.clientMessageId));
  if (index === -1) return [...rows, message];
  const next = rows.slice();
  next[index] = { ...rows[index], ...message };
  return next;
}

function formatWhen(value: string | null | undefined, locale: Locale) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', sameDay
    ? { hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function conversationTitle(item: ConversationRow, ar: boolean) {
  return item.productName || (ar ? 'زائر' : 'Visitor');
}

function sourceLabel(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return { href: parsed.href, label: `${parsed.host}${path}` };
  } catch {
    return null;
  }
}

function ChatInbox({
  locale,
  initialAvailability,
  canReply,
  canAssign,
}: {
  locale: Locale;
  initialAvailability: Availability;
  canReply: boolean;
  canAssign: boolean;
}) {
  const ar = locale === 'ar';
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [picked, setPicked] = useState<ConversationRow | null>(null);
  const [messages, setMessages] = useState<ChatLine[]>([]);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'OPEN' | 'CLOSED' | ''>('OPEN');
  const [availability, setAvailability] = useState<Availability>(initialAvailability);
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const [visitorTyping, setVisitorTyping] = useState(false);
  const activeId = useRef<string | null>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const typingPulse = useRef<{ active: boolean; lastSent: number; timer?: number }>({ active: false, lastSent: 0 });
  const typingIdle = useRef(0);
  const listQuery = useRef({ filter, query });
  const reloadList = useRef<() => void>(() => undefined);
  const current = conversations.find((item) => item.id === active) ?? (picked?.id === active ? picked : null);

  function listPath() {
    const params = new URLSearchParams();
    if (listQuery.current.filter) params.set('state', listQuery.current.filter);
    const q = listQuery.current.query.trim();
    if (q) params.set('q', q);
    const search = params.toString();
    return `/admin/chat/conversations${search ? `?${search}` : ''}`;
  }

  function rememberRead(id: string, sequence: number) {
    if (sequence <= 0) return;
    setConversations((rows) => rows.map((item) => (item.id === id ? { ...item, unread: 0 } : item)));
    void staffFetch(`/admin/chat/conversations/${id}/read`, {
      method: 'POST',
      body: JSON.stringify({ sequence }),
    }).catch(() => undefined);
  }

  useEffect(() => {
    let alive = true;
    const refreshList = () => {
      void staffFetch<ConversationRow[]>(listPath()).then((items) => {
        if (!alive) return;
        const rows = Array.isArray(items) ? items : [];
        const openId = activeId.current;
        setConversations(openId ? rows.map((item) => (item.id === openId ? { ...item, unread: 0 } : item)) : rows);
        setReady(true);
      }).catch(() => {
        if (!alive) return;
        setReady(true);
        toast(ar ? 'تعذر تحميل المحادثات.' : 'Could not load conversations.', 'err');
      });
    };
    const refreshThread = (id: string) => {
      void staffFetch<ChatThread | ChatLine[]>(`/admin/chat/conversations/${id}/messages`).then((payload) => {
        if (!alive || activeId.current !== id) return;
        const lines = messageList(payload);
        setMessages(lines);
        rememberRead(id, lines.at(-1)?.sequence ?? 0);
      }).catch(() => {
        if (alive) toast(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.', 'err');
      });
    };
    reloadList.current = refreshList;
    const origin = process.env.NEXT_PUBLIC_REALTIME_ORIGIN ?? '';
    const socket = io(`${origin}/staff`, { path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('typing', (event: { conversationId?: string; authorType?: string; active?: boolean }) => {
      if (event.authorType !== 'VISITOR' || !event.conversationId || event.conversationId !== activeId.current) return;
      window.clearTimeout(typingIdle.current);
      if (!event.active) {
        setVisitorTyping(false);
        return;
      }
      setVisitorTyping(true);
      typingIdle.current = window.setTimeout(() => setVisitorTyping(false), 2800);
    });
    socket.on('message.created', (event: { conversationId?: string; message?: ChatLine }) => {
      refreshList();
      const id = activeId.current;
      if (event.message?.id && event.conversationId && id === event.conversationId) {
        const live = event.message;
        setVisitorTyping(false);
        setMessages((rows) => mergeLines(rows, live));
        rememberRead(id, live.sequence);
        return;
      }
      if (id && (!event.conversationId || event.conversationId === id)) refreshThread(id);
    });
    const onConversation = (event: { conversationId?: string; state?: ConversationRow['state'] }) => {
      refreshList();
      const id = activeId.current;
      if (event.conversationId && event.state) {
        const nextState = event.state;
        setPicked((item) => {
          if (!item || item.id !== event.conversationId) return item;
          return { ...item, state: nextState };
        });
      }
      if (id && (!event.conversationId || event.conversationId === id)) refreshThread(id);
    };
    socket.on('conversation.updated', onConversation);
    return () => {
      alive = false;
      window.clearTimeout(typingIdle.current);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [ar]);

  useEffect(() => {
    listQuery.current = { filter, query };
    const timer = window.setTimeout(() => reloadList.current(), query.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [filter, query]);

  useEffect(() => {
    const node = streamRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, active, visitorTyping]);

  function emitTyping(activeTyping: boolean) {
    const id = activeId.current;
    const socket = socketRef.current;
    if (!id || !socket?.connected) return;
    socket.emit('typing', { conversationId: id, active: activeTyping });
  }

  function noteTyping(hasText: boolean) {
    const now = Date.now();
    window.clearTimeout(typingPulse.current.timer);
    if (!hasText) {
      if (typingPulse.current.active) {
        typingPulse.current.active = false;
        emitTyping(false);
      }
      return;
    }
    if (!typingPulse.current.active || now - typingPulse.current.lastSent > 1000) {
      typingPulse.current.active = true;
      typingPulse.current.lastSent = now;
      emitTyping(true);
    }
    typingPulse.current.timer = window.setTimeout(() => {
      typingPulse.current.active = false;
      emitTyping(false);
    }, 1400);
  }

  async function open(item: ConversationRow) {
    noteTyping(false);
    setVisitorTyping(false);
    activeId.current = item.id;
    setActive(item.id);
    setPicked(item);
    setConversations((rows) => rows.map((row) => (row.id === item.id ? { ...row, unread: 0 } : row)));
    try {
      const payload = await staffFetch<ChatThread | ChatLine[]>(`/admin/chat/conversations/${item.id}/messages`);
      if (activeId.current !== item.id) return;
      const lines = messageList(payload);
      setMessages(lines);
      rememberRead(item.id, lines.at(-1)?.sequence ?? item.lastSequence);
    } catch {
      if (activeId.current === item.id) setMessages([]);
      toast(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.', 'err');
    }
  }

  function closeThread() {
    noteTyping(false);
    setVisitorTyping(false);
    activeId.current = null;
    setActive(null);
    setPicked(null);
    setMessages([]);
  }

  async function send() {
    if (!active || !canReply || !draft.trim() || sending || current?.state === 'CLOSED') return;
    const body = draft.trim();
    noteTyping(false);
    const clientMessageId = crypto.randomUUID();
    setMessages((rows) => [...rows, { id: clientMessageId, body, sequence: 0, authorType: 'STAFF', clientMessageId }]);
    setDraft('');
    setSending(true);
    try {
      const socket = socketRef.current;
      let message: (ChatLine & { error?: string }) | null = null;
      if (socket?.connected) {
        try {
          message = (await socket.timeout(4000).emitWithAck('message.send', { conversationId: active, body, clientMessageId })) as ChatLine & { error?: string };
        } catch {
          message = null;
        }
      }
      if (!message?.id || message.error) {
        message = await staffFetch<ChatLine>(`/admin/chat/conversations/${active}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body, clientMessageId }),
        });
      }
      if (!message?.id) throw new Error('failed');
      setMessages((rows) => mergeLines(rows, message));
      rememberRead(active, message.sequence);
      setConversations((rows) => rows
        .map((item) => (item.id === active
          ? { ...item, preview: body, previewAuthor: 'STAFF', lastMessageAt: new Date().toISOString(), unread: 0 }
          : item))
        .sort((left, right) => Date.parse(right.lastMessageAt ?? '') - Date.parse(left.lastMessageAt ?? '')));
    } catch {
      setMessages((rows) => rows.filter((item) => item.id !== clientMessageId && item.clientMessageId !== clientMessageId));
      setDraft(body);
      toast(ar ? 'تعذر إرسال الرد.' : 'The reply could not be sent.', 'err');
    } finally {
      setSending(false);
    }
  }

  async function changeAvailability(next: Availability) {
    const previous = availability;
    setAvailability(next);
    try {
      await staffFetch('/admin/chat/availability', { method: 'PATCH', body: JSON.stringify({ availabilityPreference: next }) });
    } catch {
      setAvailability(previous);
      toast(ar ? 'تعذر تحديث الحالة.' : 'Could not update availability.', 'err');
    }
  }

  async function changeState(id: string, state: 'OPEN' | 'CLOSED') {
    try {
      await staffFetch(`/admin/chat/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ state }) });
      setPicked((item) => {
        if (!item || item.id !== id) return item;
        return { ...item, state };
      });
      setConversations((rows) => rows.map((item) => (item.id === id ? { ...item, state } : item)));
      reloadList.current();
      toast(state === 'CLOSED' ? (ar ? 'تم إنهاء المحادثة.' : 'Conversation ended.') : (ar ? 'أُعيد فتح المحادثة.' : 'Conversation reopened.'));
    } catch {
      toast(ar ? 'تعذر تحديث المحادثة.' : 'Could not update the conversation.', 'err');
    }
  }

  const filters: { id: 'OPEN' | 'CLOSED' | ''; ar: string; en: string }[] = [
    { id: 'OPEN', ar: 'مفتوحة', en: 'Open' },
    { id: '', ar: 'الكل', en: 'All' },
    { id: 'CLOSED', ar: 'مغلقة', en: 'Closed' },
  ];
  const emptyList = query.trim()
    ? (ar ? 'لا توجد نتائج.' : 'No matches.')
    : filter === 'OPEN'
      ? (ar ? 'لا توجد محادثات مفتوحة.' : 'No open conversations.')
      : (ar ? 'لا توجد محادثات.' : 'No conversations.');
  const page = sourceLabel(current?.sourceUrl ?? null);

  return (
    <div className="desk-chat">
      <DeskHead
        kicker={ar ? 'التواصل' : 'Communication'}
        title={ar ? 'المحادثات' : 'Live chat'}
        description={ABOUT.chat?.[ar ? 0 : 1]}
        actions={(
          <select className="desk-availability" value={availability} aria-label={ar ? 'الحالة' : 'Availability'} onChange={(event) => void changeAvailability(event.target.value as Availability)}>
            <option value="AVAILABLE">{ar ? 'متاح' : 'Available'}</option>
            <option value="AWAY">{ar ? 'بعيد' : 'Away'}</option>
            <option value="OFFLINE">{ar ? 'غير متصل' : 'Offline'}</option>
          </select>
        )}
      />
      <div className={`desk-chat-board${active ? ' is-thread' : ''}`}>
        <section className="desk-chat-rail" aria-label={ar ? 'قائمة المحادثات' : 'Conversations'}>
          <div className="desk-chat-tools">
            <label className="desk-search">
              <Search className="icon" aria-hidden="true" />
              <input value={query} placeholder={ar ? 'بحث' : 'Search'} aria-label={ar ? 'بحث في المحادثات' : 'Search conversations'} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <div className="desk-chat-filters">
              {filters.map((item) => (
                <button key={item.id || 'all'} className={`desk-chip${filter === item.id ? ' is-hot' : ''}`} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                  {ar ? item.ar : item.en}
                </button>
              ))}
            </div>
          </div>
          <div className="desk-chat-list">
            {!ready ? <p className="desk-chat-empty">{ar ? 'جارٍ التحميل.' : 'Loading.'}</p> : conversations.length === 0 ? <p className="desk-chat-empty">{emptyList}</p> : conversations.map((item) => (
              <button key={item.id} className={`desk-chat-item${item.id === active ? ' is-current' : ''}${item.unread > 0 ? ' is-unread' : ''}`} type="button" onClick={() => void open(item)}>
                <span className="desk-chat-row">
                  <strong>{conversationTitle(item, ar)}</strong>
                  <time dateTime={item.lastMessageAt ?? undefined}>{formatWhen(item.lastMessageAt, locale)}</time>
                </span>
                <span className="desk-chat-preview">{item.preview || (ar ? 'لا توجد رسائل بعد' : 'No messages yet')}</span>
                <span className="desk-chat-meta">
                  <span className="pill">{item.locale === 'ar' ? 'عربي' : 'EN'}</span>
                  {item.state === 'CLOSED' ? <span className="pill">{ar ? 'مغلقة' : 'Closed'}</span> : null}
                  {item.unread > 0 ? <span className="desk-chat-unread">{item.unread > 99 ? '99+' : item.unread}</span> : null}
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="desk-chat-thread" aria-label={ar ? 'الرسائل' : 'Messages'}>
          {current ? (
            <header className="desk-chat-head">
              <div>
                <button className="desk-chat-back" type="button" onClick={closeThread}>{ar ? 'المحادثات' : 'Conversations'}</button>
                <h2>{conversationTitle(current, ar)}</h2>
                <p>
                  <span>{current.locale === 'ar' ? 'عربي' : 'English'}</span>
                  {current.state === 'CLOSED' ? <span> · {ar ? 'مغلقة' : 'Closed'}</span> : null}
                  {page ? <> · <a href={page.href} target="_blank" rel="noreferrer"><bdi dir="ltr">{page.label}</bdi></a></> : null}
                </p>
              </div>
              {canAssign && current.state !== 'CLOSED' ? (
                <button className="btn btn-outline" type="button" onClick={() => void changeState(current.id, 'CLOSED')}>{ar ? 'إنهاء المحادثة' : 'End chat'}</button>
              ) : null}
              {canAssign && current.state === 'CLOSED' ? (
                <button className="btn btn-outline" type="button" onClick={() => void changeState(current.id, 'OPEN')}>{ar ? 'إعادة الفتح' : 'Reopen'}</button>
              ) : null}
            </header>
          ) : null}
          <div className="desk-chat-stream" ref={streamRef}>
            {messages.length === 0 ? (
              <p className="desk-chat-empty">{current ? (ar ? 'لا توجد رسائل بعد.' : 'No messages yet.') : (ar ? 'اختر محادثة من القائمة.' : 'Choose a conversation from the list.')}</p>
            ) : messages.map((message) => (
              <article key={message.id} className={`desk-chat-bubble is-${message.authorType === 'VISITOR' ? 'visitor' : message.authorType === 'SYSTEM' ? 'system' : 'staff'}`}>
                {message.authorType === 'SYSTEM' ? null : <small>{message.authorType === 'STAFF' ? (ar ? 'الفريق' : 'Team') : (ar ? 'الزائر' : 'Visitor')}</small>}
                <p>{message.body}</p>
                {message.createdAt ? <time dateTime={message.createdAt}>{formatWhen(message.createdAt, locale)}</time> : null}
              </article>
            ))}
            {visitorTyping ? (
              <p className="typing-cue" role="status">
                <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                {ar ? 'الزائر يكتب' : 'Visitor is typing'}
              </p>
            ) : null}
          </div>
          {current?.state === 'CLOSED' ? (
            <div className="desk-chat-closed">
              <p>{ar ? 'هذه المحادثة مغلقة.' : 'This conversation is closed.'}</p>
            </div>
          ) : current ? (
            <form className="desk-chat-form" onSubmit={(event) => { event.preventDefault(); void send(); }}>
              <textarea
                value={draft}
                rows={2}
                disabled={!current || !canReply || sending}
                aria-label={ar ? 'الرد' : 'Reply'}
                placeholder={current ? (canReply ? (ar ? 'اكتب الرد' : 'Write a reply') : (ar ? 'ليست لديك صلاحية الرد' : 'You cannot reply')) : (ar ? 'اختر محادثة أولاً' : 'Choose a conversation first')}
                onChange={(event) => { const value = event.target.value; setDraft(value); noteTyping(value.trim().length > 0); }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
              <button className="icon-btn" type="submit" aria-label={ar ? 'رد' : 'Reply'} title={ar ? 'رد' : 'Reply'} disabled={!current || !canReply || sending || !draft.trim()}>
                <Send className="icon" aria-hidden="true" />
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </div>
  );
}

type ChannelRow = { kind: 'phone' | 'email' | 'whatsapp' | 'address'; value: string; enabled: boolean; sortOrder: number };
type SocialRow = { network: string; url: string; enabled: boolean };

function readChannels(value: Record<string, unknown>): ChannelRow[] {
  const rows = Array.isArray(value.channels) ? value.channels : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<ChannelRow>;
    if (row.kind !== 'phone' && row.kind !== 'email' && row.kind !== 'whatsapp' && row.kind !== 'address') return [];
    return [{ kind: row.kind, value: String(row.value ?? ''), enabled: row.enabled !== false, sortOrder: Number(row.sortOrder ?? 0) }];
  });
}

function readSocials(value: Record<string, unknown>): SocialRow[] {
  const rows = Array.isArray(value.socialLinks) ? value.socialLinks : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<SocialRow>;
    const network = String(row.network ?? '').trim();
    const url = String(row.url ?? '').trim();
    if (!network && !url) return [];
    return [{ network, url, enabled: row.enabled !== false }];
  });
}

function prepareSocials(rows: SocialRow[], locale: 'ar' | 'en') {
  const socialLinks = [];
  for (const item of rows) {
    const network = canonicalNetwork(item.network);
    const raw = item.url.trim();
    if (!network && !raw) continue;
    if (!network || !raw) {
      return { error: locale === 'ar' ? 'أكمل اسم الشبكة والرابط، أو احذف الصف الفارغ.' : 'Fill the network and link, or remove the empty row.' };
    }
    const url = normalizeSocialUrl(network, raw);
    try {
      socialLinks.push({ network, url: new URL(url).toString(), enabled: item.enabled, sortOrder: socialLinks.length });
    } catch {
      return { error: locale === 'ar' ? `الرابط غير صالح: ${raw}` : `Invalid link: ${raw}` };
    }
  }
  return { socialLinks };
}

function channelControl(kind: ChannelRow['kind']) {
  if (kind === 'email') return { type: 'email' as const, inputMode: 'email' as const, dir: 'ltr' as const, placeholder: 'name@example.com' };
  if (kind === 'phone' || kind === 'whatsapp') return { type: 'tel' as const, inputMode: 'tel' as const, dir: 'ltr' as const, placeholder: '+20' };
  return { type: 'text' as const, inputMode: 'text' as const, dir: undefined, placeholder: '' };
}

function SettingsDesk({ locale }: { locale: Locale }) {
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [logoMediaId, setLogoMediaId] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [socials, setSocials] = useState<SocialRow[]>([]);
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [copy, setCopy] = useState<Record<string, { companyName: string; greeting: string; offlineMessage: string; footerNote: string }>>({});
  function rememberCopy(value: Record<string, unknown>) {
    const rows = (value.translations as { locale: string; companyName?: string; greeting?: string; offlineMessage?: string; footerNote?: string }[]) ?? [];
    setCopy(Object.fromEntries(rows.map((item) => [item.locale, {
      companyName: item.companyName ?? '',
      greeting: item.greeting ?? '',
      offlineMessage: item.offlineMessage ?? '',
      footerNote: item.footerNote ?? '',
    }])));
  }
  useEffect(() => {
    void staffFetch<Record<string, unknown>>('/admin/settings').then((value) => {
      setSettings(value);
      setChannels(readChannels(value));
      setSocials(readSocials(value));
      rememberCopy(value);
      setLogoMediaId(typeof value.logoMediaId === 'string' ? value.logoMediaId : null);
      const media = value.logoMedia as { storageKey?: string } | null;
      setLogoPreview(media?.storageKey ? `/media/${media.storageKey}/w960.webp` : null);
    });
  }, []);
  if (!settings) return <BrandMark variant="icon" alt="" />;
  const currentSettings = settings;
  const translations = (currentSettings.translations as { locale: string; companyName: string; greeting: string; offlineMessage: string; footerNote: string }[]) ?? [];
  async function save(formData: FormData) {
    if (channels.some((item) => !item.value.trim())) {
      toast(locale === 'ar' ? 'أكمل قيمة كل قناة أو احذفها.' : 'Fill every channel value or remove it.', 'err');
      return;
    }
    if (channels.some((item) => item.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.value.trim()))) {
      toast(locale === 'ar' ? 'البريد غير صالح.' : 'The email is not valid.', 'err');
      return;
    }
    const mapUrl = String(formData.get('mapUrl') ?? '').trim();
    if (mapUrl) {
      try {
        const parsed = new URL(mapUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('bad');
      } catch {
        toast(locale === 'ar' ? 'رابط الخريطة غير صالح.' : 'The map link is not valid.', 'err');
        return;
      }
    }
    const prepared = prepareSocials(socials, locale);
    if ('error' in prepared) {
      toast(prepared.error ?? '', 'err');
      return;
    }
    try {
      const saved = await staffFetch<Record<string, unknown>>('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          revision: currentSettings.revision,
          defaultCurrency: String(formData.get('defaultCurrency') ?? 'EGP').trim().toUpperCase() || 'EGP',
          timezone: String(formData.get('timezone') ?? 'Africa/Cairo'),
          leaveMessageEnabled: formData.get('leaveMessageEnabled') === 'on',
          presencePolicy: String(formData.get('presencePolicy') ?? 'CONNECTION_ONLY'),
          mapUrl: mapUrl || null,
          logoMediaId,
          translations: (['ar', 'en'] as const).map((code) => ({
            locale: code,
            companyName: String(formData.get(`companyName-${code}`) ?? 'ALSAKR'),
            greeting: String(formData.get(`greeting-${code}`) ?? ''),
            offlineMessage: String(formData.get(`offline-${code}`) ?? ''),
            footerNote: String(formData.get(`footer-${code}`) ?? ''),
          })),
          channels: channels.map((item, index) => ({
            kind: item.kind,
            value: item.value.trim(),
            enabled: item.enabled,
            sortOrder: index,
          })),
          socialLinks: prepared.socialLinks,
          hours: ((currentSettings.hours as { weekday: number; startMinute: number | null; endMinute: number | null; closed: boolean; sortOrder: number }[]) ?? []).map((item) => ({
            weekday: item.weekday,
            startMinute: item.startMinute,
            endMinute: item.endMinute,
            closed: item.closed,
            sortOrder: item.sortOrder,
          })),
        }),
      });
      setSettings(saved);
      setChannels(readChannels(saved));
      setSocials(readSocials(saved));
      rememberCopy(saved);
      setLogoMediaId(typeof saved.logoMediaId === 'string' ? saved.logoMediaId : null);
      toast(locale === 'ar' ? 'تم الحفظ.' : 'Saved.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    }
  }
  const activeCopy = copy[editLocale] ?? { companyName: '', greeting: '', offlineMessage: '', footerNote: '' };
  return (
    <form className="desk-stack" action={save} noValidate>
      <div className="studio-page">
      <DeskHead
        kicker={locale === 'ar' ? 'النظام' : 'System'}
        title={locale === 'ar' ? 'الإعدادات' : 'Settings'}
        description={ABOUT.settings?.[locale === 'ar' ? 0 : 1]}
        actions={(
          <div className="home-lang" role="group" aria-label={locale === 'ar' ? 'لغة التحرير' : 'Editing language'}>
            <button type="button" className={editLocale === 'ar' ? 'is-active' : ''} aria-pressed={editLocale === 'ar'} onClick={() => setEditLocale('ar')}>العربية</button>
            <button type="button" className={editLocale === 'en' ? 'is-active' : ''} aria-pressed={editLocale === 'en'} onClick={() => setEditLocale('en')}>English</button>
          </div>
        )}
      />
      <div className="admin-panel" style={{ display: 'grid', gap: '0.7rem' }}>
        <strong>{locale === 'ar' ? 'شعار الشركة' : 'Company logo'}</strong>
        <img src={logoPreview ?? '/brand/logo.webp'} alt="ALSAKR" style={{ height: '2.25rem', width: 'auto' }} />
        <input
          className="settings-file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label={locale === 'ar' ? 'رفع شعار' : 'Upload logo'}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const body = new FormData();
            body.set('file', file);
            void staffFetch<{ id: string; url: string }>('/admin/media/upload', { method: 'POST', body }).then((asset) => {
              setLogoMediaId(asset.id);
              setLogoPreview(asset.url);
              toast(locale === 'ar' ? 'تم تجهيز الشعار. احفظ الإعدادات لتطبيقه.' : 'Logo is ready. Save settings to apply it.');
            }).catch((error: unknown) => toast(error instanceof Error ? error.message : 'Error', 'err'));
          }}
        />
        {logoMediaId ? (
          <button className="btn btn-outline" type="button" onClick={() => { setLogoMediaId(null); setLogoPreview(null); }}>
            {locale === 'ar' ? 'العودة إلى الشعار الافتراضي' : 'Use the default logo'}
          </button>
        ) : null}
      </div>
      <div className="admin-panel settings-grid">
        <div className="pair">
          <label className="field">{locale === 'ar' ? 'العملة' : 'Currency'}<input className="input-code" name="defaultCurrency" dir="ltr" maxLength={3} autoComplete="off" spellCheck={false} defaultValue={String(settings.defaultCurrency ?? 'EGP')} /></label>
          <label className="field">{locale === 'ar' ? 'المنطقة الزمنية' : 'Timezone'}<input name="timezone" dir="ltr" autoComplete="off" spellCheck={false} defaultValue={String(settings.timezone ?? 'Africa/Cairo')} /></label>
        </div>
        <label className="field">{locale === 'ar' ? 'رابط الخريطة' : 'Map link'}<input name="mapUrl" type="url" inputMode="url" dir="ltr" autoComplete="off" spellCheck={false} placeholder="https://" defaultValue={String(settings.mapUrl ?? '')} /></label>
        <label className="check-line"><input name="leaveMessageEnabled" type="checkbox" defaultChecked={Boolean(settings.leaveMessageEnabled)} />{locale === 'ar' ? 'السماح بترك رسالة' : 'Allow leave-a-message'}</label>
        <label className="field">
          {locale === 'ar' ? 'ظهور المحادثة' : 'Chat availability'}
          <select name="presencePolicy" defaultValue={String(settings.presencePolicy ?? 'CONNECTION_ONLY')}>
            <option value="CONNECTION_ONLY">{locale === 'ar' ? 'عند اتصال أحد الموظفين' : 'While a teammate is connected'}</option>
            <option value="BUSINESS_HOURS">{locale === 'ar' ? 'خلال ساعات العمل' : 'During business hours'}</option>
          </select>
        </label>
      </div>
      {translations.map((item) => (
        <fieldset key={item.locale} className="locale-fields" hidden={item.locale !== editLocale}>
          <legend>{item.locale === 'ar' ? (locale === 'ar' ? 'العربية' : 'Arabic') : (locale === 'ar' ? 'الإنجليزية' : 'English')}</legend>
          <label>{locale === 'ar' ? 'اسم الشركة' : 'Company name'}<input name={`companyName-${item.locale}`} value={copy[item.locale]?.companyName ?? item.companyName} onChange={(event) => setCopy((state) => ({ ...state, [item.locale]: { ...(state[item.locale] ?? activeCopy), companyName: event.target.value } }))} /></label>
          <label>{locale === 'ar' ? 'التحية' : 'Greeting'}<textarea name={`greeting-${item.locale}`} value={copy[item.locale]?.greeting ?? item.greeting} onChange={(event) => setCopy((state) => ({ ...state, [item.locale]: { ...(state[item.locale] ?? activeCopy), greeting: event.target.value } }))} /></label>
          <label>{locale === 'ar' ? 'رسالة عدم التواجد' : 'Offline message'}<textarea name={`offline-${item.locale}`} value={copy[item.locale]?.offlineMessage ?? item.offlineMessage} onChange={(event) => setCopy((state) => ({ ...state, [item.locale]: { ...(state[item.locale] ?? activeCopy), offlineMessage: event.target.value } }))} /></label>
          <label>{locale === 'ar' ? 'ملاحظة التذييل' : 'Footer note'}<textarea name={`footer-${item.locale}`} value={copy[item.locale]?.footerNote ?? item.footerNote} onChange={(event) => setCopy((state) => ({ ...state, [item.locale]: { ...(state[item.locale] ?? activeCopy), footerNote: event.target.value } }))} /></label>
        </fieldset>
      ))}
      <div className="admin-panel" style={{ display: 'grid', gap: '0.7rem' }}>
        <strong>{locale === 'ar' ? 'قنوات التواصل' : 'Contact channels'}</strong>
        <p className="text-sm text-muted-text">{locale === 'ar' ? 'رقم الهاتف يظهر في الشريط العلوي. لا يُعرض رقم إن لم تُضفه هنا.' : 'A phone number appears in the top bar. Nothing is shown until you add one.'}</p>
        {channels.map((channel, index) => {
          const control = channelControl(channel.kind);
          return (
          <div key={`${channel.kind}-${index}`} className="channel-row">
            <select value={channel.kind} aria-label={locale === 'ar' ? 'نوع القناة' : 'Channel type'} onChange={(event) => setChannels((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, kind: event.target.value as ChannelRow['kind'] } : item))}>
              <option value="phone">{locale === 'ar' ? 'هاتف' : 'Phone'}</option>
              <option value="email">{locale === 'ar' ? 'بريد' : 'Email'}</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="address">{locale === 'ar' ? 'عنوان' : 'Address'}</option>
            </select>
            <input type={control.type} inputMode={control.inputMode} dir={control.dir} placeholder={control.placeholder} autoComplete="off" spellCheck={control.type === 'text'} value={channel.value} aria-label={locale === 'ar' ? 'القيمة' : 'Value'} onChange={(event) => setChannels((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item))} />
            <label className="check-line"><input type="checkbox" checked={channel.enabled} onChange={(event) => setChannels((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, enabled: event.target.checked } : item))} />{locale === 'ar' ? 'ظاهر' : 'Visible'}</label>
            <button
              className="btn btn-outline"
              type="button"
              onClick={() => {
                setChannels((current) => current.filter((_, itemIndex) => itemIndex !== index));
                toast(locale === 'ar' ? 'تم حذف القناة. احفظ الإعدادات.' : 'Channel removed. Save settings.');
              }}
            >
              {locale === 'ar' ? 'حذف' : 'Delete'}
            </button>
          </div>
          );
        })}
        <button className="btn btn-outline" type="button" onClick={() => setChannels((current) => [...current, { kind: 'phone', value: '', enabled: true, sortOrder: current.length }])}>
          {locale === 'ar' ? 'إضافة قناة' : 'Add channel'}
        </button>
      </div>
      <div className="admin-panel" style={{ display: 'grid', gap: '0.7rem' }}>
        <strong>{locale === 'ar' ? 'روابط التواصل' : 'Social links'}</strong>
        <p className="text-sm text-muted-text">{locale === 'ar' ? 'واتساب وفيسبوك ويوتيوب وأي شبكة أخرى تظهر في الفوتر بعد الحفظ وهي مفعّلة.' : 'WhatsApp, Facebook, YouTube and any other network appear in the footer after you save them as visible.'}</p>
        {socials.map((item, index) => {
          const preset = isPresetNetwork(item.network) ? canonicalNetwork(item.network) : 'other';
          return (
            <div key={`${item.network}-${index}`} className={preset === 'other' ? 'social-row is-custom' : 'social-row'}>
              <select
                value={preset}
                aria-label={locale === 'ar' ? 'الشبكة' : 'Network'}
                onChange={(event) => {
                  const next = event.target.value;
                  setSocials((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, network: next === 'other' ? '' : next } : row));
                }}
              >
                {SOCIAL_NETWORKS.map((network) => (
                  <option key={network.id} value={network.id}>{locale === 'ar' ? network.ar : network.en}</option>
                ))}
                <option value="other">{locale === 'ar' ? 'أخرى' : 'Other'}</option>
              </select>
              {preset === 'other' ? (
                <input
                  value={item.network}
                  aria-label={locale === 'ar' ? 'اسم الشبكة' : 'Network name'}
                  placeholder={locale === 'ar' ? 'اسم الشبكة' : 'Network name'}
                  onChange={(event) => setSocials((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, network: event.target.value } : row))}
                />
              ) : null}
              <input
                type={preset === 'whatsapp' ? 'tel' : 'url'}
                inputMode={preset === 'whatsapp' ? 'tel' : 'url'}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                value={item.url}
                aria-label={locale === 'ar' ? 'الرابط' : 'Link'}
                placeholder={preset === 'whatsapp' ? '+20 أو https://wa.me/…' : 'https://'}
                onChange={(event) => setSocials((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, url: event.target.value } : row))}
              />
              <label className="flex items-center gap-2"><input type="checkbox" checked={item.enabled} onChange={(event) => setSocials((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, enabled: event.target.checked } : row))} />{locale === 'ar' ? 'ظاهر' : 'Visible'}</label>
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => {
                  setSocials((current) => current.filter((_, rowIndex) => rowIndex !== index));
                  toast(locale === 'ar' ? 'تم حذف الرابط. احفظ الإعدادات.' : 'Link removed. Save settings.');
                }}
              >
                {locale === 'ar' ? 'حذف' : 'Delete'}
              </button>
            </div>
          );
        })}
        <button className="btn btn-outline" type="button" onClick={() => setSocials((current) => [...current, { network: 'facebook', url: '', enabled: true }])}>
          {locale === 'ar' ? 'إضافة رابط' : 'Add a link'}
        </button>
      </div>
      <button className="btn btn-ink" type="submit">{locale === 'ar' ? 'حفظ' : 'Save'}</button>
      </div>
    </form>
  );
}

function UsersDesk({ locale }: { locale: Locale }) {
  const [users, setUsers] = useState<{ id: string; email: string; displayName: string; status: string }[]>([]);
  const [composing, setComposing] = useState(false);
  async function reload() {
    setUsers(await staffFetch('/admin/users'));
  }
  useEffect(() => {
    let active = true;
    staffFetch<{ id: string; email: string; displayName: string; status: string }[]>('/admin/users')
      .then((items) => {
        if (active) setUsers(items);
      })
      .catch((error: unknown) => {
        if (active) toast(error instanceof Error ? error.message : 'Error', 'err');
      });
    return () => {
      active = false;
    };
  }, []);
  async function create(formData: FormData) {
    try {
      await staffFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          email: formData.get('email'),
          displayName: formData.get('displayName'),
          password: formData.get('password'),
          roleKeys: [String(formData.get('role') ?? 'editor')],
        }),
      });
      toast(locale === 'ar' ? 'تم إنشاء المستخدم.' : 'User created.');
      setComposing(false);
      await reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Error', 'err');
    }
  }
  return (
    <div className="desk-stack">
      <DeskHead
        kicker={locale === 'ar' ? 'النظام' : 'System'}
        title={locale === 'ar' ? 'المستخدمون' : 'Users'}
        description={ABOUT.users?.[locale === 'ar' ? 0 : 1]}
        actions={(
          <button className="btn btn-ink" type="button" onClick={() => setComposing(true)}>
            <Plus className="icon" aria-hidden="true" />
            {locale === 'ar' ? 'إضافة' : 'Add'}
          </button>
        )}
      />
      {users.length === 0 ? <p className="desk-dashed">{locale === 'ar' ? 'لا يوجد مستخدمون.' : 'No users.'}</p> : (
        <div className="admin-panel" style={{ overflowX: 'auto', marginTop: '1rem' }}>
          <table className="data-table">
            <thead><tr><th>{locale === 'ar' ? 'الاسم' : 'Name'}</th><th>{locale === 'ar' ? 'البريد' : 'Email'}</th><th>{locale === 'ar' ? 'الحالة' : 'Status'}</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.displayName}</td><td>{user.email}</td><td><span className="pill pill-ok">{user.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {composing ? (
        <DeskDialog locale={locale} title={locale === 'ar' ? 'مستخدم جديد' : 'New user'} onClose={() => setComposing(false)}>
          <form className="desk-dialog-form" action={create}>
            <label>{locale === 'ar' ? 'الاسم' : 'Name'}<input name="displayName" autoComplete="name" required /></label>
            <label>{locale === 'ar' ? 'البريد' : 'Email'}<input name="email" type="email" inputMode="email" dir="ltr" autoComplete="off" spellCheck={false} required /></label>
            <label>{locale === 'ar' ? 'كلمة المرور' : 'Password'}<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
            <label>
              {locale === 'ar' ? 'الدور' : 'Role'}
              <select name="role" defaultValue="editor">
                <option value="editor">editor</option>
                <option value="support">support</option>
                <option value="admin">admin</option>
              </select>
            </label>
            <button className="btn btn-ink" type="submit">{locale === 'ar' ? 'إضافة' : 'Add'}</button>
          </form>
        </DeskDialog>
      ) : null}
    </div>
  );
}

type AuditItem = {
  id: string;
  action: string;
  createdAt: string;
  metadata: unknown;
  actor: { id: string; displayName: string; email: string } | null;
};

const AUDIT_PAGE_SIZE = 15;

const AUDIT_NOUNS: Record<string, { ar: string; en: string; arMany: string; enMany: string }> = {
  page: { ar: 'صفحة', en: 'a page', arMany: 'الصفحات', enMany: 'pages' },
  category: { ar: 'تصنيف', en: 'a category', arMany: 'التصنيفات', enMany: 'categories' },
  product: { ar: 'منتج', en: 'a product', arMany: 'المنتجات', enMany: 'products' },
  service: { ar: 'خدمة', en: 'a service', arMany: 'الخدمات', enMany: 'services' },
  project: { ar: 'مشروع', en: 'a project', arMany: 'المشروعات', enMany: 'projects' },
  album: { ar: 'ألبوم', en: 'an album', arMany: 'الألبومات', enMany: 'albums' },
  home: { ar: 'قسم في الصفحة الرئيسية', en: 'a homepage section', arMany: 'أقسام الصفحة الرئيسية', enMany: 'homepage sections' },
  settings: { ar: 'الإعدادات', en: 'settings', arMany: 'الإعدادات', enMany: 'settings' },
  navigation: { ar: 'رابط تنقل', en: 'a navigation link', arMany: 'روابط التنقل', enMany: 'navigation links' },
  media: { ar: 'ملف وسائط', en: 'a media file', arMany: 'ملفات الوسائط', enMany: 'media files' },
  user: { ar: 'مستخدم', en: 'a user', arMany: 'المستخدمين', enMany: 'users' },
  chat: { ar: 'محادثة', en: 'a conversation', arMany: 'المحادثات', enMany: 'conversations' },
};

function auditDetail(metadata: unknown, locale: Locale) {
  if (!metadata || typeof metadata !== 'object') return '';
  const record = metadata as { locale?: unknown; href?: unknown };
  const notes: string[] = [];
  if (record.locale === 'ar' || record.locale === 'en') {
    notes.push(locale === 'ar' ? (record.locale === 'ar' ? 'العربية' : 'الإنجليزية') : (record.locale === 'ar' ? 'Arabic' : 'English'));
  }
  if (typeof record.href === 'string' && record.href) notes.push(record.href);
  return notes.length ? ` (${notes.join(' · ')})` : '';
}

function describeAudit(action: string, locale: Locale, metadata: unknown) {
  const ar = locale === 'ar';
  const [head, ...rest] = action.split('.');
  const verb = rest.join('.');
  const noun = AUDIT_NOUNS[head] ?? { ar: head, en: head, arMany: head, enMany: head };
  const phrases: Record<string, string> = ar
    ? {
        create: `أنشأ ${noun.ar}`,
        update: `عدّل ${noun.ar}`,
        publish: `نشر ${noun.ar}`,
        unpublish: `ألغى نشر ${noun.ar}`,
        archive: `أرشف ${noun.ar}`,
        restore: `استعاد ${noun.ar}`,
        reorder: `أعاد ترتيب ${noun.arMany}`,
        delete: `حذف ${noun.ar}`,
        upload: `رفع ${noun.ar}`,
        text: `حدّث نص ${noun.ar}`,
        password: `غيّر كلمة مرور ${noun.ar}`,
        login: 'سجّل الدخول',
        'password-reset': 'أعاد تعيين كلمة المرور',
        'mfa-enabled': 'فعّل التحقق بخطوتين',
        prices: 'حدّث أسعار المنتجات',
        'media.attach': `أضاف صورة إلى ${noun.ar}`,
        'media.detach': `أزال صورة من ${noun.ar}`,
      }
    : {
        create: `Created ${noun.en}`,
        update: `Updated ${noun.en}`,
        publish: `Published ${noun.en}`,
        unpublish: `Unpublished ${noun.en}`,
        archive: `Archived ${noun.en}`,
        restore: `Restored ${noun.en}`,
        reorder: `Reordered ${noun.enMany}`,
        delete: `Deleted ${noun.en}`,
        upload: `Uploaded ${noun.en}`,
        text: `Updated the text of ${noun.en}`,
        password: `Changed the password of ${noun.en}`,
        login: 'Signed in',
        'password-reset': 'Reset a password',
        'mfa-enabled': 'Enabled two-factor authentication',
        prices: 'Updated product prices',
        'media.attach': `Added an image to ${noun.en}`,
        'media.detach': `Removed an image from ${noun.en}`,
      };
  return `${phrases[verb] ?? action}${auditDetail(metadata, locale)}`;
}

function formatAuditTime(value: string, locale: Locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function AuditDesk({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [items, setItems] = useState<AuditItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));

  async function load(nextPage: number) {
    setLoading(true);
    try {
      const payload = await staffFetch<{ items: AuditItem[]; page: number; total: number }>(`/admin/audit?page=${nextPage}&pageSize=${AUDIT_PAGE_SIZE}`);
      setItems(payload.items);
      setPage(payload.page);
      setTotal(payload.total);
      setReady(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1).catch(() => {
      setReady(true);
      toast(ar ? 'تعذر تحميل السجل.' : 'Could not load the audit log.', 'err');
    });
  }, [locale]);

  const from = total === 0 ? 0 : (page - 1) * AUDIT_PAGE_SIZE + 1;
  const to = Math.min(page * AUDIT_PAGE_SIZE, total);

  return (
    <div className="desk-stack">
      <DeskHead kicker={ar ? 'النظام' : 'System'} title={ar ? 'السجل' : 'Audit'} description={ABOUT.audit?.[ar ? 0 : 1]} />
      {!ready ? <p className="desk-dashed">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p> : total === 0 ? (
        <p className="desk-dashed">{ar ? 'لا توجد أحداث.' : 'No events.'}</p>
      ) : (
        <>
          <div className="admin-panel" style={{ overflowX: 'auto', marginTop: '1rem' }}>
            <table className="data-table audit-table">
              <thead>
                <tr>
                  <th>{ar ? 'الوقت' : 'Time'}</th>
                  <th>{ar ? 'المستخدم' : 'User'}</th>
                  <th>{ar ? 'ماذا فعل' : 'What they did'}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const name = item.actor?.displayName?.trim() || (ar ? 'النظام' : 'System');
                  return (
                    <tr key={item.id}>
                      <td><bdi>{formatAuditTime(item.createdAt, locale)}</bdi></td>
                      <td>
                        <span className="audit-who">
                          <strong>{name}</strong>
                          {item.actor?.email ? <small><bdi dir="ltr">{item.actor.email}</bdi></small> : null}
                        </span>
                      </td>
                      <td title={item.action}>{describeAudit(item.action, locale, item.metadata)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="inbox-pager">
            <p>{ar ? `${from}–${to} من ${total}` : `${from}–${to} of ${total}`}</p>
            <div>
              <button className="btn btn-outline" type="button" disabled={loading || page <= 1} onClick={() => void load(page - 1).catch(() => toast(ar ? 'تعذر تحميل السجل.' : 'Could not load the audit log.', 'err'))}>{ar ? 'السابق' : 'Previous'}</button>
              <span>{ar ? `${page} / ${pages}` : `${page} / ${pages}`}</span>
              <button className="btn btn-outline" type="button" disabled={loading || page >= pages} onClick={() => void load(page + 1).catch(() => toast(ar ? 'تعذر تحميل السجل.' : 'Could not load the audit log.', 'err'))}>{ar ? 'التالي' : 'Next'}</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
