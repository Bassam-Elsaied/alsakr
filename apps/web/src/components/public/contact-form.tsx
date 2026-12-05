'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MessageSquareText, Send, UserRound } from 'lucide-react';

export function ContactForm({ locale }: { locale: 'ar' | 'en' }) {
  const ar = locale === 'ar';
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'error' | 'limited'>('idle');
  const copy = ar
    ? {
        title: 'أرسل استفسارك',
        note: 'اكتب وسيلة نرد عليك من خلالها. هذه الصفحة للاستفسار، ومن غير إتمام شراء.',
        name: 'الاسم',
        method: 'وسيلة التواصل',
        methodHint: 'هاتف أو بريد إلكتروني',
        subject: 'الموضوع',
        message: 'الرسالة',
        messageHint: 'صف المنتج أو الخدمة. عشر أحرف على الأقل.',
        submit: 'إرسال الرسالة',
        sending: 'جارٍ الإرسال',
        successTitle: 'وصلت الرسالة',
        success: 'سنراجعها ونرد على الوسيلة التي كتبتها.',
        again: 'إرسال رسالة أخرى',
        products: 'تصفح المنتجات',
        error: 'تعذر إرسال الرسالة. راجع الحقول ثم أعد المحاولة.',
        limited: 'وصلت إلى حد الرسائل. حاول مرة أخرى بعد قليل.',
      }
    : {
        title: 'Send an inquiry',
        note: 'Leave a way for us to reply. This page is for inquiries, with no checkout.',
        name: 'Name',
        method: 'Contact method',
        methodHint: 'Phone or email',
        subject: 'Subject',
        message: 'Message',
        messageHint: 'Describe the product or service. At least 10 characters.',
        submit: 'Send message',
        sending: 'Sending',
        successTitle: 'Message received',
        success: 'We will review it and reply on the method you wrote.',
        again: 'Send another message',
        products: 'Browse products',
        error: 'The message could not be sent. Check the fields and try again.',
        limited: 'You reached the message limit. Try again in a little while.',
      };

  useEffect(() => {
    if (status === 'ok') successRef.current?.focus();
  }, [status]);

  async function submit(formData: FormData) {
    setPending(true);
    setStatus('idle');
    try {
      const response = await fetch('/api/v1/public/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          locale,
          name: formData.get('name'),
          contactMethod: formData.get('contactMethod'),
          subject: formData.get('subject'),
          body: formData.get('message'),
          companyWebsite: '',
        }),
      });
      if (response.ok) {
        formRef.current?.reset();
        setStatus('ok');
        return;
      }
      setStatus(response.status === 429 ? 'limited' : 'error');
    } catch {
      setStatus('error');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="contact-card">
      <h2>{copy.title}</h2>
      <p>{copy.note}</p>
      {status === 'ok' ? (
        <div className="contact-success" role="status" tabIndex={-1} ref={successRef}>
          <CheckCircle2 className="icon" aria-hidden="true" />
          <h3>{copy.successTitle}</h3>
          <p>{copy.success}</p>
          <div className="contact-links">
            <button className="btn btn-gold" type="button" onClick={() => setStatus('idle')}>{copy.again}</button>
            <a className="btn btn-outline" href={`/${locale}/products`}>{copy.products}</a>
          </div>
        </div>
      ) : (
        <form ref={formRef} action={submit}>
          <fieldset className="contact-form" disabled={pending}>
            <div className="contact-pair">
              <label className="field">
                {copy.name}
                <span className="field-icon">
                  <UserRound className="icon" aria-hidden="true" />
                  <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
                </span>
              </label>
              <label className="field">
                {copy.method}
                <span className="field-icon">
                  <Mail className="icon" aria-hidden="true" />
                  <input name="contactMethod" required minLength={3} maxLength={200} autoComplete="on" aria-describedby="contact-method-hint" />
                </span>
                <span className="contact-hint" id="contact-method-hint">{copy.methodHint}</span>
              </label>
            </div>
            <label className="field">
              {copy.subject}
              <span className="field-icon">
                <MessageSquareText className="icon" aria-hidden="true" />
                <input name="subject" required minLength={3} maxLength={160} />
              </span>
            </label>
            <label className="field">
              {copy.message}
              <textarea name="message" required minLength={10} maxLength={5000} aria-describedby="contact-message-hint" />
              <span className="contact-hint" id="contact-message-hint">{copy.messageHint}</span>
            </label>
            <input className="contact-trap" name="companyWebsite" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <button className="btn btn-gold" type="submit">
              <Send className="icon" aria-hidden="true" />
              {pending ? copy.sending : copy.submit}
            </button>
          </fieldset>
          {status === 'limited' ? <p className="notice notice-err" role="alert"><AlertCircle className="icon" aria-hidden="true" />{copy.limited}</p> : null}
          {status === 'error' ? <p className="notice notice-err" role="alert"><AlertCircle className="icon" aria-hidden="true" />{copy.error}</p> : null}
        </form>
      )}
    </section>
  );
}
