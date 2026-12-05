'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function RelatedRail({ locale, children }: { locale: 'ar' | 'en'; children: React.ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, startX: 0, scroll: 0, moved: false });
  const [edges, setEdges] = useState({ prev: true, next: false, overflow: true });
  const ar = locale === 'ar';

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () => {
      const max = Math.max(0, el.scrollWidth - el.clientWidth);
      const rtl = getComputedStyle(el).direction === 'rtl';
      const pos = rtl && el.scrollLeft <= 0 ? -el.scrollLeft : el.scrollLeft;
      setEdges({
        overflow: max > 8,
        prev: pos <= 4,
        next: pos >= max - 4,
      });
    };
    el.dataset.ready = '1';
    update();
    const frame = requestAnimationFrame(update);
    const timer = window.setTimeout(update, 250);
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  function step(direction: 1 | -1) {
    const el = rail.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(':scope > *');
    const styles = getComputedStyle(el);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 16;
    const amount = (card?.offsetWidth ?? el.clientWidth) + gap;
    const sign = styles.direction === 'rtl' ? -1 : 1;
    el.scrollBy({ left: direction * amount * sign, behavior: 'smooth' });
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const el = rail.current;
    if (!el) return;
    drag.current = { active: true, startX: event.clientX, scroll: el.scrollLeft, moved: false };
    el.classList.add('is-dragging');
    el.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const el = rail.current;
    if (!el || !drag.current.active) return;
    const delta = event.clientX - drag.current.startX;
    if (Math.abs(delta) > 5) drag.current.moved = true;
    el.scrollLeft = drag.current.scroll - delta;
  }

  function stop(event: React.PointerEvent<HTMLDivElement>) {
    const el = rail.current;
    drag.current.active = false;
    el?.classList.remove('is-dragging');
    if (el?.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    window.setTimeout(() => {
      drag.current.moved = false;
    }, 0);
  }

  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!drag.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className="related-rail">
      {edges.overflow ? (
        <button
          type="button"
          className="related-nav is-prev"
          aria-label={ar ? 'المنتجات السابقة' : 'Previous products'}
          disabled={edges.prev}
          onClick={() => step(-1)}
        >
          {ar ? <ChevronRight className="icon" aria-hidden="true" /> : <ChevronLeft className="icon" aria-hidden="true" />}
        </button>
      ) : null}
      <div
        ref={rail}
        className="related-scroll"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onClickCapture={onClickCapture}
      >
        {children}
      </div>
      {edges.overflow ? (
        <button
          type="button"
          className="related-nav is-next"
          aria-label={ar ? 'المنتجات التالية' : 'Next products'}
          disabled={edges.next}
          onClick={() => step(1)}
        >
          {ar ? <ChevronLeft className="icon" aria-hidden="true" /> : <ChevronRight className="icon" aria-hidden="true" />}
        </button>
      ) : null}
    </div>
  );
}
