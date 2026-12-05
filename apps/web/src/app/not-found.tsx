import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="container-page page-intro" style={{ minHeight: '70vh' }}>
      <div className="gold-rule" />
      <p className="section-kicker" style={{ marginTop: '1rem' }}>404</p>
      <h1 className="display">ALSAKR</h1>
      <p className="text-muted-text">{'الصفحة غير متاحة.'}</p>
      <a className="btn btn-ink" href="/ar" style={{ marginTop: '1.5rem' }}>
        <ArrowLeft className="icon" aria-hidden="true" />
        الرئيسية
      </a>
    </main>
  );
}
