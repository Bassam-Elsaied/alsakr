'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImageOff, X } from 'lucide-react';

export type GalleryShot = { url: string; fullUrl?: string; alt: string };

export type GalleryAlbum = {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverUrl: string | null;
  images?: GalleryShot[];
};

export function GalleryBand({
  locale,
  title,
  body,
  allHref,
  allLabel,
  albums,
}: {
  locale: 'ar' | 'en';
  title: string;
  body?: string;
  allHref: string;
  allLabel: string;
  albums: GalleryAlbum[];
}) {
  const headingId = useId();
  const filmRef = useRef<HTMLDivElement>(null);
  const shotRef = useRef<HTMLButtonElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const wasZoomed = useRef(false);
  const [albumIndex, setAlbumIndex] = useState(0);
  const [photo, setPhoto] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const ar = locale === 'ar';
  const Forward = ar ? ArrowLeft : ArrowRight;
  const PrevIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const count = albums.length;
  const safeAlbum = count ? Math.min(albumIndex, count - 1) : 0;
  const album = albums[safeAlbum];

  const step = useCallback((delta: number) => {
    const current = albums[Math.min(albumIndex, Math.max(albums.length - 1, 0))];
    if (!current) return;
    const photos = shotsOf(current);
    const nextPhoto = photo + delta;
    if (photos.length && nextPhoto >= 0 && nextPhoto < photos.length) {
      setPhoto(nextPhoto);
      return;
    }
    if (albums.length < 2) {
      if (photos.length < 2) return;
      setPhoto((nextPhoto + photos.length) % photos.length);
      return;
    }
    const nextAlbum = (albumIndex + (delta > 0 ? 1 : -1) + albums.length) % albums.length;
    const nextCount = shotsOf(albums[nextAlbum]!).length;
    setAlbumIndex(nextAlbum);
    setPhoto(delta > 0 || nextCount === 0 ? 0 : nextCount - 1);
  }, [albumIndex, albums, photo]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (paused || reduced || zoomed) return;
    const total = albums.reduce((sum, item) => sum + shotsOf(item).length, 0);
    if (total < 2) return;
    const timer = window.setTimeout(() => step(1), 4800);
    return () => window.clearTimeout(timer);
  }, [albums, paused, reduced, step, zoomed]);

  useEffect(() => {
    if (zoomed) zoomRef.current?.focus();
    else if (wasZoomed.current) shotRef.current?.focus();
    wasZoomed.current = zoomed;
  }, [zoomed]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setZoomed(false);
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const forward = event.key === 'ArrowRight';
        step(ar ? (forward ? -1 : 1) : (forward ? 1 : -1));
      }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [ar, step, zoomed]);

  useEffect(() => {
    const film = filmRef.current;
    const current = film?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!film || !current) return;
    const frame = film.getBoundingClientRect();
    const thumb = current.getBoundingClientRect();
    if (thumb.left >= frame.left && thumb.right <= frame.right) return;
    const delta = thumb.left < frame.left ? thumb.left - frame.left - 8 : thumb.right - frame.right + 8;
    film.scrollBy({ left: delta, behavior: reduced ? 'auto' : 'smooth' });
  }, [photo, safeAlbum, reduced]);

  if (!album) return null;

  const shots = shotsOf(album);
  const shotIndex = shots.length ? Math.min(photo, shots.length - 1) : 0;
  const shot = shots[shotIndex];
  const href = `/${locale}/gallery/${album.slug}`;
  const canStep = albums.reduce((sum, item) => sum + shotsOf(item).length, 0) > 1;
  const openLabel = ar ? 'عرض الألبوم' : 'View album';

  function chooseAlbum(index: number) {
    setAlbumIndex(index);
    setPhoto(0);
  }

  return (
    <section
      className="section gallery-band"
      aria-roledescription={ar ? 'معرض' : 'gallery'}
      aria-labelledby={headingId}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="container-page">
        <div className="gallery-head">
          <div className="gallery-intro">
            <div className="gallery-kicker">
              <i aria-hidden="true" />
              {ar ? 'من المعرض' : 'From the gallery'}
            </div>
            <h2 id={headingId}>{title}</h2>
            {body ? <p>{body}</p> : null}
          </div>
          <a className="gallery-all" href={allHref}>
            {allLabel}
            <Forward className="icon icon-sm" aria-hidden="true" />
          </a>
        </div>

        <div className={count > 1 ? 'gallery-layout' : 'gallery-layout is-solo'}>
          <div className="gallery-stage">
            <div className="gallery-frame">
              {shot ? (
                <button
                  ref={shotRef}
                  type="button"
                  className="gallery-shot"
                  aria-label={ar ? `تكبير الصورة: ${album.title}` : `Enlarge photo: ${album.title}`}
                  onClick={() => setZoomed(true)}
                >
                  <img key={`${album.id}-${stageSrc(shot)}`} src={stageSrc(shot)} alt={shot.alt || album.title} />
                </button>
              ) : (
                <span className="gallery-shot is-empty" aria-hidden="true">
                  <ImageOff className="icon icon-lg" />
                </span>
              )}
              {canStep ? (
                <>
                  <button type="button" className="gallery-arrow is-prev" aria-label={ar ? 'الصورة السابقة' : 'Previous photo'} onClick={() => step(-1)}>
                    <PrevIcon className="icon" aria-hidden="true" />
                  </button>
                  <button type="button" className="gallery-arrow is-next" aria-label={ar ? 'الصورة التالية' : 'Next photo'} onClick={() => step(1)}>
                    <NextIcon className="icon" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
            {shots.length > 1 ? (
              <div className="gallery-film" ref={filmRef} role="group" aria-label={ar ? 'صور الألبوم' : 'Album photos'}>
                {shots.map((item, index) => {
                  const active = index === shotIndex;
                  return (
                    <button
                      key={`${item.url}-${index}`}
                      type="button"
                      className={active ? 'is-active' : undefined}
                      aria-current={active ? 'true' : undefined}
                      aria-label={item.alt || `${album.title} ${index + 1}`}
                      onClick={() => setPhoto(index)}
                    >
                      <img src={item.url || item.fullUrl} alt="" />
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="gallery-meta">
              <div>
                {shots.length ? (
                  <p className="gallery-index" dir="ltr">
                    <b>{pad(shotIndex + 1)}</b>
                    <span>/</span>
                    {pad(shots.length)}
                  </p>
                ) : null}
                <h3>
                  <a href={href}>{album.title}</a>
                </h3>
                {album.description ? <p>{album.description}</p> : null}
              </div>
              <a className="gallery-open" href={href}>
                {openLabel}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
          </div>

          {count > 1 ? (
            <ul className="gallery-picks" aria-label={ar ? 'الألبومات' : 'Albums'}>
              {albums.map((item, index) => {
                const active = index === safeAlbum;
                const thumb = item.images?.[0]?.url || item.coverUrl;
                const photos = shotsOf(item).length;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={active ? 'gallery-pick is-active' : 'gallery-pick'}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => chooseAlbum(index)}
                    >
                      <span className="gallery-pick-thumb">
                        {thumb ? <img src={thumb} alt="" /> : <ImageOff className="icon" aria-hidden="true" />}
                      </span>
                      <span className="gallery-pick-copy">
                        <strong>{item.title}</strong>
                        {photos ? <span>{photoLabel(photos, ar)}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
      {zoomed && shot ? (
        <div
          ref={zoomRef}
          className="gallery-zoom"
          role="dialog"
          aria-modal="true"
          aria-label={shot.alt || album.title}
          tabIndex={-1}
          onClick={() => setZoomed(false)}
        >
          <button type="button" className="gallery-zoom-close" aria-label={ar ? 'إغلاق' : 'Close'} onClick={() => setZoomed(false)}>
            <X className="icon" aria-hidden="true" />
          </button>
          <img src={stageSrc(shot)} alt={shot.alt || album.title} onClick={(event) => event.stopPropagation()} />
          {shots.length > 1 ? (
            <>
              <button type="button" className="gallery-zoom-arrow is-prev" aria-label={ar ? 'الصورة السابقة' : 'Previous photo'} onClick={(event) => { event.stopPropagation(); step(-1); }}>
                <PrevIcon className="icon" aria-hidden="true" />
              </button>
              <button type="button" className="gallery-zoom-arrow is-next" aria-label={ar ? 'الصورة التالية' : 'Next photo'} onClick={(event) => { event.stopPropagation(); step(1); }}>
                <NextIcon className="icon" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function stageSrc(shot: GalleryShot) {
  if (shot.fullUrl) return shot.fullUrl;
  return shot.url.replace(/\/w\d+\.webp$/, '/w960.webp');
}

function shotsOf(album: GalleryAlbum) {
  const images = (album.images ?? []).filter((item) => item.url || item.fullUrl);
  if (images.length) return images;
  if (album.coverUrl) return [{ url: album.coverUrl, fullUrl: album.coverUrl, alt: album.title }];
  return [];
}

function photoLabel(count: number, ar: boolean) {
  if (ar) {
    if (count === 1) return 'صورة واحدة';
    if (count === 2) return 'صورتان';
    return `${count} صور`;
  }
  return `${count} photo${count === 1 ? '' : 's'}`;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}
