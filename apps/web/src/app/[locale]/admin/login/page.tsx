import type { Metadata } from 'next';
import { LoginForm } from '@/components/admin/login-form';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === 'en' ? 'Staff sign in' : 'دخول الموظفين' };
}

export default async function AdminLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <LoginForm locale={locale === 'en' ? 'en' : 'ar'} />;
}
