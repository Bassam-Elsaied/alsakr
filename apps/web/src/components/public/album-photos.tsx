'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

type Shot = { url: string; thumbUrl?: string; alt: string };

export function AlbumPhotos({ locale, title, images }: { locale: 'ar' | 'en'; title: string; images: Shot[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const ar = locale === 'ar';
  const PrevIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const shot = index == null ? null : images[index];

  useEffect(() => {
    if (index == null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIndex(null);
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const forward = event.key === 'ArrowRight';
        const delta = ar ? (forward ? -1 : 1) : (forward ? 1 : -1);
        setIndex((current) => (current == null ? current : (current + delta + images.length) % images.length));
      }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [ar, images.length, index]);

  return (
    <>
      <div className="album-photos">
        {images.map((image, imageIndex) => (
          <button
            key={`${image.url}-${imageIndex}`}
            type="button"
            className="album-photo"
            aria-label={ar ? `تكبير الصورة: ${image.alt || title}` : `Enlarge photo: ${image.alt || title}`}
            onClick={() => setIndex(imageIndex)}
          >
            <img src={image.thumbUrl || image.url} alt={image.alt || title} />
          </button>
        ))}
      </div>
      {shot && index != null ? (
        <div className="gallery-zoom" role="dialog" aria-modal="true" aria-label={shot.alt || title} onClick={() => setIndex(null)}>
          <button type="button" className="gallery-zoom-close" aria-label={ar ? 'إغلاق' : 'Close'} onClick={() => setIndex(null)}>
            <X className="icon" aria-hidden="true" />
          </button>
          <img src={shot.url} alt={shot.alt || title} onClick={(event) => event.stopPropagation()} />
          {images.length > 1 ? (
            <>
              <button type="button" className="gallery-zoom-arrow is-prev" aria-label={ar ? 'الصورة السابقة' : 'Previous photo'} onClick={(event) => { event.stopPropagation(); setIndex((index - 1 + images.length) % images.length); }}>
                <PrevIcon className="icon" aria-hidden="true" />
              </button>
              <button type="button" className="gallery-zoom-arrow is-next" aria-label={ar ? 'الصورة التالية' : 'Next photo'} onClick={(event) => { event.stopPropagation(); setIndex((index + 1) % images.length); }}>
                <NextIcon className="icon" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
