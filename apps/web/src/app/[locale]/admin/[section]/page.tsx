import { notFound, redirect } from 'next/navigation';
import { AdminDesk } from '@/components/admin/admin-desk';

const sections = ['home', 'pages', 'navigation', 'categories', 'products', 'services', 'projects', 'albums', 'contacts', 'chat', 'settings', 'users', 'audit'] as const;

export default async function AdminSection({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  if (section === 'categorie' || section === 'category') redirect(`/${safeLocale}/admin/categories`);
  if (!sections.includes(section as (typeof sections)[number])) notFound();
  return <AdminDesk locale={safeLocale} section={section as (typeof sections)[number]} />;
}
