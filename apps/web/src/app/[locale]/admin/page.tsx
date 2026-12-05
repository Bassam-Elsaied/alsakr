import { AdminDesk } from '@/components/admin/admin-desk';

export default async function AdminHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <AdminDesk locale={locale === 'en' ? 'en' : 'ar'} section="overview" />;
}
