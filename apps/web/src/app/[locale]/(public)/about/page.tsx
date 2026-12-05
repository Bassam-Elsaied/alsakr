import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { isAboutPath, parseAboutPage, safeAboutPath } from '@alsakr/contracts';
import { cmsMetadata } from '@/components/public/cms-page';
import { apiGet } from '@/lib/api';
import { notFound } from 'next/navigation';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return cmsMetadata(locale === 'en' ? 'en' : 'ar', 'about', '/about');
}

function withLocale(locale: string, href: string, fallback: string) {
  const path = safeAboutPath(href, fallback).replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
  return `/${locale}${path.startsWith('/') ? path : `/${path}`}`;
}

function blocks(value: string) {
  return value
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function media(url: string) {
  return isAboutPath(url) ? url : '';
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = locale === 'en' ? 'en' : 'ar';
  const ar = safeLocale === 'ar';
  const page = await apiGet<{ title: string; body: string }>(
    `/public/pages/about?locale=${safeLocale}`,
  );
  if (!page) notFound();

  const doc = parseAboutPage(page.body, safeLocale);
  const Forward = ar ? ArrowLeft : ArrowRight;
  const storyImage = media(doc.storyImageUrl);
  const story = blocks(doc.storyBody);
  const pillars = doc.pillars.filter((item) => item.title.trim());
  const ways = doc.ways.filter((item) => item.title.trim());
  const logos = doc.logos.filter((item) => item.name.trim() || media(item.imageUrl));
  const links = doc.links.filter((item) => item.title.trim());
  const headline = doc.headline.trim() || page.title;

  return (
    <article className="about-page">
      <header className="about-hero">
        <div className="container-page about-hero-copy">
          <nav className="about-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href={`/${safeLocale}`}>{ar ? 'الرئيسية' : 'Home'}</a>
            <span />
            <strong>{page.title}</strong>
          </nav>
          {doc.kicker.trim() ? (
            <p className="about-kicker">
              <span />
              {doc.kicker}
            </p>
          ) : null}
          <h1>
            {headline}
            {doc.headlineAccent.trim() ? (
              <span className="about-accent">{doc.headlineAccent}</span>
            ) : null}
          </h1>
          {doc.script.trim() ? <p className="about-script">{doc.script}</p> : null}
          {doc.lead.trim() ? <p className="about-lead">{doc.lead}</p> : null}
          {doc.primaryLabel.trim() || doc.secondaryLabel.trim() ? (
            <div className="about-actions">
              {doc.primaryLabel.trim() ? (
                <a
                  className="btn btn-gold"
                  href={withLocale(safeLocale, doc.primaryHref, '/products')}
                >
                  {doc.primaryLabel}
                  <Forward className="icon icon-sm" aria-hidden="true" />
                </a>
              ) : null}
              {doc.secondaryLabel.trim() ? (
                <a
                  className="btn btn-outline"
                  href={withLocale(safeLocale, doc.secondaryHref, '/contact')}
                >
                  {doc.secondaryLabel}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {doc.showStory && (doc.storyTitle.trim() || story.length) ? (
        <section className="about-band">
          <div className={`container-page about-split${storyImage ? ' has-photo' : ''}`}>
            <div>
              {doc.storyKicker.trim() ? (
                <p className="about-kicker">
                  <span />
                  {doc.storyKicker}
                </p>
              ) : null}
              <h2>
                {doc.storyTitle}
                {doc.storyAccent.trim() ? (
                  <span className="about-accent">{doc.storyAccent}</span>
                ) : null}
              </h2>
              {story.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
            {storyImage ? (
              <figure>
                <img src={storyImage} alt={doc.storyImageAlt} />
              </figure>
            ) : null}
          </div>
        </section>
      ) : null}

      {doc.showPillars && pillars.length ? (
        <section className="about-band">
          <div className="container-page">
            <div className="about-intro">
              <div>
                {doc.pillarsKicker.trim() ? (
                  <p className="about-kicker">
                    <span />
                    {doc.pillarsKicker}
                  </p>
                ) : null}
                <h2>
                  {doc.pillarsTitle}
                  {doc.pillarsAccent.trim() ? (
                    <span className="about-accent">{doc.pillarsAccent}</span>
                  ) : null}
                </h2>
              </div>
              {doc.pillarsIntro.trim() ? <p>{doc.pillarsIntro}</p> : null}
            </div>
            <ol className="about-pillars">
              {pillars.map((item, index) => (
                <li key={`${item.title}-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  {item.text.trim() ? <p>{item.text}</p> : null}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {doc.showWays && ways.length ? (
        <section className="about-band">
          <div className="container-page">
            {doc.waysKicker.trim() ? (
              <p className="about-kicker">
                <span />
                {doc.waysKicker}
              </p>
            ) : null}
            <h2>
              {doc.waysTitle}
              {doc.waysAccent.trim() ? (
                <span className="about-accent">{doc.waysAccent}</span>
              ) : null}
            </h2>
            {doc.waysIntro.trim() ? <p className="about-intro-copy">{doc.waysIntro}</p> : null}
            <ol className="about-ways">
              {ways.map((item, index) => (
                <li key={`${item.title}-${index}`}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  {item.text.trim() ? <p>{item.text}</p> : null}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {doc.showLogos && logos.length ? (
        <section className="about-band" aria-label={doc.logosTitle}>
          <div className="container-page">
            {doc.logosTitle.trim() ? <h2 className="about-logos-title">{doc.logosTitle}</h2> : null}
            <ul className="about-logos">
              {logos.map((item) => {
                const src = media(item.imageUrl);
                return (
                  <li key={`${item.name}-${src}`}>
                    {src ? (
                      <img src={src} alt={item.imageAlt || item.name} />
                    ) : (
                      <span>{item.name}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {doc.showLinks && links.length ? (
        <section className="about-band">
          <div className="container-page">
            {doc.linksKicker.trim() ? (
              <p className="about-kicker">
                <span />
                {doc.linksKicker}
              </p>
            ) : null}
            {doc.linksTitle.trim() ? <h2>{doc.linksTitle}</h2> : null}
            <ul className="about-links">
              {links.map((item) => {
                const src = media(item.imageUrl);
                return (
                  <li key={item.title}>
                    <a href={withLocale(safeLocale, item.href, '/products')}>
                      {src ? <img src={src} alt={item.imageAlt || ''} /> : null}
                      <strong>{item.title}</strong>
                      {item.text.trim() ? <span>{item.text}</span> : null}
                      <em>
                        {ar ? 'عرض' : 'View'}{' '}
                        <Forward className="icon icon-sm" aria-hidden="true" />
                      </em>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {doc.showClose && (doc.closeTitle.trim() || doc.closeBody.trim()) ? (
        <section className="about-close">
          <div className="container-page">
            {doc.closeKicker.trim() ? (
              <p className="about-kicker">
                <span />
                {doc.closeKicker}
              </p>
            ) : null}
            <h2>
              {doc.closeTitle}
              {doc.closeAccent.trim() ? (
                <span className="about-accent">{doc.closeAccent}</span>
              ) : null}
            </h2>
            {doc.closeBody.trim() ? <p>{doc.closeBody}</p> : null}
            {doc.closeLabel.trim() ? (
              <a className="btn btn-gold" href={withLocale(safeLocale, doc.closeHref, '/contact')}>
                {doc.closeLabel}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            ) : null}
            {doc.closeNote.trim() ? <p className="about-note">{doc.closeNote}</p> : null}
          </div>
        </section>
      ) : null}
    </article>
  );
}
