'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { StaffApiError, staffFetch } from '@/lib/staff-api';

export function LoginForm({ locale }: { locale: 'ar' | 'en' }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const ar = locale === 'ar';
  const copy = ar
    ? {
        kicker: 'ALSAKR',
        title: 'لوحة الإدارة',
        lead: 'سجّل الدخول لإدارة محتوى الموقع.',
        formTitle: 'بيانات الدخول',
        email: 'البريد الإلكتروني',
        password: 'كلمة المرور',
        code: 'رمز التحقق',
        codeHint: 'من تطبيق التحقق، أو أحد رموز الاستعادة.',
        show: 'إظهار كلمة المرور',
        hide: 'إخفاء كلمة المرور',
        submit: 'تسجيل الدخول',
        pending: 'جارٍ التحقق',
        failed: 'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.',
        codeFailed: 'رمز التحقق غير صحيح.',
        back: 'العودة إلى الموقع',
        secure: 'مخصص لموظفي الصقر',
        language: 'اللغة',
      }
    : {
        kicker: 'ALSAKR',
        title: 'Dashboard',
        lead: 'Sign in to manage the site’s content.',
        formTitle: 'Sign in',
        email: 'Email',
        password: 'Password',
        code: 'Authentication code',
        codeHint: 'From your authenticator app, or a recovery code.',
        show: 'Show password',
        hide: 'Hide password',
        submit: 'Sign in',
        pending: 'Checking',
        failed: 'Sign-in failed. Check the email and password.',
        codeFailed: 'That authentication code was not accepted.',
        back: 'Back to the site',
        secure: 'For ALSAKR staff only',
        language: 'Language',
      };

  async function submit(formData: FormData) {
    setPending(true);
    setError('');
    const code = String(formData.get('totp') ?? '').trim();
    try {
      await staffFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: formData.get('email'),
          password: formData.get('password'),
          ...(code ? { totp: code } : {}),
        }),
      });
      router.push(`/${locale}/admin`);
      router.refresh();
    } catch (caught) {
      if (caught instanceof StaffApiError && caught.code === 'mfa_required') {
        setNeedsCode(true);
      } else if (needsCode) {
        setError(copy.codeFailed);
      } else {
        setError(copy.failed);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="staff-login">
      <div className="staff-login-wrap">
        <div className="staff-login-toolbar">
          <a className="staff-back" href={`/${locale}`}>{copy.back}</a>
          <div className="lang-switch" role="group" aria-label={copy.language}>
            <a href="/ar/admin/login" hrefLang="ar" lang="ar" className={ar ? 'is-active' : undefined} aria-current={ar ? 'page' : undefined}>العربية</a>
            <span aria-hidden="true" />
            <a href="/en/admin/login" hrefLang="en" lang="en" className={ar ? undefined : 'is-active'} aria-current={ar ? undefined : 'page'}>English</a>
          </div>
        </div>
        <img className="staff-login-mark" src="/brand/logo.webp" alt="" width={168} height={72} />
        <h1 id="staff-login-title">{copy.title}</h1>
        <p className="staff-login-lead">{copy.lead}</p>
        <form className="staff-login-card" action={submit}>
          <label className="field">
            {copy.email}
            <input name="email" type="email" required autoComplete="username" autoFocus={!needsCode} spellCheck={false} />
          </label>
          <label className="field">
            {copy.password}
            <span className="staff-password">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={12}
                autoComplete="current-password"
              />
              <button
                className="staff-reveal"
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? copy.hide : copy.show}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff className="icon" aria-hidden="true" /> : <Eye className="icon" aria-hidden="true" />}
              </button>
            </span>
          </label>
          {needsCode ? (
            <label className="field">
              {copy.code}
              <input name="totp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} required minLength={6} maxLength={80} autoFocus />
              <span className="staff-hint">{copy.codeHint}</span>
            </label>
          ) : null}
          {error ? <p className="notice notice-err" role="alert"><AlertCircle className="icon" aria-hidden="true" />{error}</p> : null}
          <button className="btn btn-ink" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? copy.pending : copy.submit}
          </button>
          <p className="staff-secure"><ShieldCheck className="icon" aria-hidden="true" />{copy.secure}</p>
        </form>
      </div>
    </main>
  );
}
