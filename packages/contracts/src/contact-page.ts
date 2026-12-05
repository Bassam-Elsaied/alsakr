export type ContactLink = { label: string; href: string };

export type ContactPageCopy = {
  v: 1;
  lead: string;
  showAfter: boolean;
  afterTitle: string;
  steps: string[];
  links: ContactLink[];
};

const ARABIC: ContactPageCopy = {
  v: 1,
  lead: '',
  showAfter: true,
  afterTitle: 'بعد الإرسال',
  steps: ['نقرأ الاسم والطلب.', 'نراجع التفاصيل  .', 'نرد على الوسيلة التي كتبتها.'],
  links: [
    { label: 'المنتجات', href: '/products' },
    { label: 'الخدمات', href: '/services' },
  ],
};

const ENGLISH: ContactPageCopy = {
  v: 1,
  lead: '',
  showAfter: true,
  afterTitle: 'After you send',
  steps: ['We read the name and the request.', 'We check the details .', 'We reply on the method you wrote.'],
  links: [
    { label: 'Products', href: '/products' },
    { label: 'Services', href: '/services' },
  ],
};

function cut(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function stepsOf(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((item) => (typeof item === 'string' ? [item.trim().slice(0, 180)] : [])).slice(0, 6);
}

function linksOf(value: unknown, fallback: ContactLink[]) {
  if (!Array.isArray(value)) return fallback;
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<ContactLink>;
    const label = cut(row.label, 40);
    const href = cut(row.href, 300);
    if (!label && !href) return [];
    return [{ label, href }];
  }).slice(0, 4);
}

export function contactPageDefaults(locale: 'ar' | 'en'): ContactPageCopy {
  return locale === 'en' ? { ...ENGLISH, steps: [...ENGLISH.steps], links: ENGLISH.links.map((item) => ({ ...item })) } : { ...ARABIC, steps: [...ARABIC.steps], links: ARABIC.links.map((item) => ({ ...item })) };
}

export function parseContactPage(body: string, locale: 'ar' | 'en'): ContactPageCopy {
  const defaults = contactPageDefaults(locale);
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    try {
      const value = JSON.parse(trimmed) as Partial<ContactPageCopy>;
      if (value && typeof value === 'object' && (value.v === 1 || 'showAfter' in value || Array.isArray(value.steps))) {
        return {
          v: 1,
          lead: typeof value.lead === 'string' ? value.lead.slice(0, 50000) : defaults.lead,
          showAfter: typeof value.showAfter === 'boolean' ? value.showAfter : defaults.showAfter,
          afterTitle: cut(value.afterTitle, 80) || (typeof value.afterTitle === 'string' ? '' : defaults.afterTitle),
          steps: stepsOf(value.steps, defaults.steps),
          links: linksOf(value.links, defaults.links),
        };
      }
    } catch {
      /* Older contact pages store the introduction as text. */
    }
  }
  return { ...defaults, lead: body.slice(0, 50000) };
}

export function serializeContactPage(copy: ContactPageCopy) {
  return JSON.stringify({
    v: 1,
    lead: copy.lead.slice(0, 50000),
    showAfter: copy.showAfter,
    afterTitle: copy.afterTitle.trim().slice(0, 80),
    steps: copy.steps.map((item) => item.trim().slice(0, 180)).slice(0, 6),
    links: copy.links.flatMap((item) => {
      const label = item.label.trim().slice(0, 40);
      const href = item.href.trim().slice(0, 300);
      if (!label && !href) return [];
      return [{ label, href }];
    }).slice(0, 4),
  });
}
