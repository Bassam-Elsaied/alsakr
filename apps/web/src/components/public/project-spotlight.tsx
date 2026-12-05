'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export type SpotlightProject = {
  id: string;
  kind: string;
  slug: string;
  title: string;
  summary: string;
  image: { url: string; alt: string } | null;
};

export function ProjectSpotlight({
  locale,
  title,
  body,
  allHref,
  allLabel,
  projects,
}: {
  locale: 'ar' | 'en';
  title: string;
  body?: string;
  allHref: string;
  allLabel: string;
  projects: SpotlightProject[];
}) {
  const headingId = useId();
  const photoRef = useRef<HTMLAnchorElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = projects.length;
  const safeIndex = count ? Math.min(index, count - 1) : 0;
  const project = projects[safeIndex];
  const ar = locale === 'ar';
  const Forward = ar ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), 6500);
    return () => window.clearTimeout(timer);
  }, [count, index, paused]);

  if (!project) return null;

  const href = projectHref(locale, project);
  const kind = project.kind === 'PREVIOUS_WORK' ? (ar ? 'عمل سابق' : 'Previous work') : ar ? 'مشروع' : 'Project';
  const openLabel = project.kind === 'PREVIOUS_WORK' ? (ar ? 'عرض العمل' : 'View work') : ar ? 'عرض المشروع' : 'View project';

  function choose(next: number) {
    setIndex(next);
  }

  function followPointer(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty('--gx', `${px * 100}%`);
    event.currentTarget.style.setProperty('--gy', `${py * 100}%`);
    if (photoRef.current) photoRef.current.style.transform = `rotateX(${(py - 0.5) * -7}deg) rotateY(${(px - 0.5) * 9}deg)`;
  }

  function resetPointer(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty('--gx', '50%');
    event.currentTarget.style.setProperty('--gy', '42%');
    if (photoRef.current) photoRef.current.style.transform = '';
  }

  return (
    <section
      className="section spot-band"
      aria-roledescription={ar ? 'عرض' : 'carousel'}
      aria-labelledby={headingId}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="container-page">
        <div className="spot-head">
          <div className="spot-intro">
            <div className="spot-kicker">
              <i aria-hidden="true" />
              {ar ? 'مختارات مميزة' : 'Featured selection'}
            </div>
            <h2 id={headingId}>{title}</h2>
            {body ? <p>{body}</p> : null}
          </div>
          <div className="spot-tools">
            {count > 1 ? (
              <span className="spot-count" dir="ltr" aria-hidden="true">
                <b>{pad(safeIndex + 1)}</b>
                <span>/</span>
                {pad(count)}
              </span>
            ) : null}
            <a className="spot-all" href={allHref}>
              {allLabel}
              <Forward className="icon icon-sm" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="spot-layout">
          <div className="spot-stage-wrap">
            <div className="spot-stage" onPointerMove={followPointer} onPointerLeave={resetPointer}>
              <div className="spot-glow" aria-hidden="true" />
              <div className="spot-frame" key={project.id}>
                <div className="spot-visual">
                  <svg className="spot-rings" viewBox="0 0 400 400" aria-hidden="true">
                    <circle cx="200" cy="200" r="128" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
                    <circle cx="200" cy="200" r="162" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.55" />
                    <circle cx="200" cy="200" r="192" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1 10" opacity="0.75" />
                    <circle cx="200" cy="38" r="3.2" className="spot-spark" />
                    <circle cx="362" cy="200" r="2.4" fill="currentColor" />
                  </svg>
                  <span className="spot-index" dir="ltr" aria-hidden="true">{pad(safeIndex + 1)}</span>
                  <a ref={photoRef} className="spot-photo" href={href} tabIndex={-1} aria-hidden="true">
                    {project.image?.url ? <img src={project.image.url} alt="" /> : <span className="spot-empty" />}
                    <span className="spot-floor" />
                  </a>
                </div>
                <div className="spot-copy">
                  <span className="spot-badge">{kind}</span>
                  <h3>
                    <a href={href}>{project.title}</a>
                  </h3>
                  {project.summary ? <p>{project.summary}</p> : null}
                  <a className="spot-cta" href={href}>
                    {openLabel}
                    <Forward className="icon icon-sm" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {count > 1 ? (
            <div className="spot-rail">
              <p className="spot-rail-label">{ar ? 'أعمال مختارة' : 'Selected work'}</p>
              <ul className="spot-list" aria-label={ar ? 'المشروعات' : 'Projects'}>
                {projects.map((item, itemIndex) => {
                  const active = itemIndex === safeIndex;
                  return (
                    <li key={item.id} className={active ? 'is-active' : undefined}>
                      <button
                        type="button"
                        className="spot-row"
                        aria-current={active ? 'true' : undefined}
                        aria-label={item.title}
                        onMouseEnter={() => choose(itemIndex)}
                        onFocus={() => choose(itemIndex)}
                        onClick={() => choose(itemIndex)}
                      >
                        <span className="spot-num" dir="ltr" aria-hidden="true">{pad(itemIndex + 1)}</span>
                        <span className="spot-thumb">
                          {item.image?.url ? <img src={item.image.url} alt="" /> : null}
                        </span>
                        <span className="spot-name">{item.title}</span>
                        <Forward className="spot-go icon icon-sm" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {ar ? `${project.title}. ${safeIndex + 1} من ${count}` : `${project.title}. ${safeIndex + 1} of ${count}`}
      </p>
    </section>
  );
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function projectHref(locale: 'ar' | 'en', project: SpotlightProject) {
  const section = project.kind === 'PREVIOUS_WORK' ? 'previous-work' : 'projects';
  return `/${locale}/${section}/${project.slug}`;
}
