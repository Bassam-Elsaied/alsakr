'use client';

import { useEffect, useState } from 'react';

type Item = { id: string; number: string; title: string };

export function PrivacyToc({ label, items }: { label: string; items: Item[] }) {
  const [current, setCurrent] = useState(items[0]?.id ?? '');
  const key = items.map((item) => item.id).join('|');

  useEffect(() => {
    const nodes = items.flatMap((item) => {
      const node = document.getElementById(item.id);
      return node ? [node] : [];
    });
    if (!nodes.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
        if (visible?.target.id) setCurrent(visible.target.id);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.15, 0.4] },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [key, items]);

  return (
    <nav className="privacy-toc" aria-label={label}>
      {label ? <p>{label}</p> : null}
      <ol>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={current === item.id ? 'true' : undefined}>
              <span>{item.number}</span>
              <span>{item.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
