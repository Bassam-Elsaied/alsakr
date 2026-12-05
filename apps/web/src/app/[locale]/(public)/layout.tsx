import { PublicShell } from '@/components/public/site-chrome';
import { apiGet, type Settings } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const settings = await apiGet<Settings>(`/public/settings?locale=${safeLocale}`, [`settings:${safeLocale}`]).catch(() => null);
  return (
    <PublicShell locale={safeLocale} settings={settings}>
      {children}
    </PublicShell>
  );
}
