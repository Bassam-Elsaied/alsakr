export type AboutStat = { value: string; label: string };
export type AboutCard = { title: string; text: string };
export type AboutLogo = { name: string; imageUrl: string; imageAlt: string };
export type AboutLinkCard = { title: string; text: string; href: string; imageUrl: string; imageAlt: string };

export type AboutPageCopy = {
  v: 2;
  kicker: string;
  headline: string;
  headlineAccent: string;
  script: string;
  lead: string;
  heroImageUrl: string;
  heroImageAlt: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  showStory: boolean;
  storyKicker: string;
  storyTitle: string;
  storyAccent: string;
  storyBody: string;
  storyImageUrl: string;
  storyImageAlt: string;
  showStats: boolean;
  statsKicker: string;
  statsTitle: string;
  statsAccent: string;
  statsCtaLabel: string;
  statsCtaHref: string;
  stats: AboutStat[];
  showPillars: boolean;
  pillarsKicker: string;
  pillarsTitle: string;
  pillarsAccent: string;
  pillarsIntro: string;
  pillars: AboutCard[];
  showWays: boolean;
  waysKicker: string;
  waysTitle: string;
  waysAccent: string;
  waysIntro: string;
  ways: AboutCard[];
  showLogos: boolean;
  logosTitle: string;
  logos: AboutLogo[];
  showLinks: boolean;
  linksKicker: string;
  linksTitle: string;
  links: AboutLinkCard[];
  showClose: boolean;
  closeKicker: string;
  closeTitle: string;
  closeAccent: string;
  closeBody: string;
  closeLabel: string;
  closeHref: string;
  closeNote: string;
};

const PATH = /^\/(?!\/)[^\s\\]*$/;

export function aboutPageDefaults(locale: 'ar' | 'en'): AboutPageCopy {
  if (locale === 'en') {
    return {
      v: 2,
      kicker: 'About us',
      headline: 'A catalog of',
      headlineAccent: 'business networks',
      script: 'Browse a product, then send an inquiry.',
      lead: 'ALSAKR is a catalog of networking equipment: switches, copper and fiber cabling, firewalls, Wi-Fi, routers, and IP phones. Nothing is purchased on the page.',
      heroImageUrl: '',
      heroImageAlt: 'ALSAKR networking equipment',
      primaryLabel: 'View products',
      primaryHref: '/products',
      secondaryLabel: 'Contact us',
      secondaryHref: '/contact',
      showStory: true,
      storyKicker: 'Why ALSAKR',
      storyTitle: 'See the product',
      storyAccent: 'before you ask',
      storyBody: 'The catalog groups switches, cabling, security, power and voice so a product can be found without a sales call first.\n\nEach card shows the summary, price and specs that are available. The next step is an inquiry, not a checkout.',
      storyImageUrl: '',
      storyImageAlt: 'Equipment from the catalog',
      showStats: true,
      statsKicker: 'By the numbers',
      statsTitle: 'What is in',
      statsAccent: 'the catalog',
      statsCtaLabel: 'Send an inquiry',
      statsCtaHref: '/contact',
      stats: [
        { value: '8', label: 'Categories' },
        { value: '16', label: 'Products' },
        { value: '14', label: 'Brands' },
        { value: '5', label: 'Services' },
      ],
      showPillars: true,
      pillarsKicker: 'How it works',
      pillarsTitle: 'Browse, read,',
      pillarsAccent: 'then ask',
      pillarsIntro: 'Three steps, from the first category to the message you send.',
      pillars: [
        { title: 'Browse', text: 'Start with a group: networking, cabling, fiber, security, power, racks or voice.' },
        { title: 'Read the card', text: 'The product page shows the summary, price and the specs published for that item.' },
        { title: 'Send an inquiry', text: 'The site is for viewing and asking. Nothing is purchased on the page.' },
      ],
      showWays: true,
      waysKicker: 'The catalog',
      waysTitle: 'What you can',
      waysAccent: 'look through',
      waysIntro: 'The lines currently published in the catalog.',
      ways: [
        { title: 'Networking', text: 'Switches, routers and wireless for offices and sites.' },
        { title: 'Cabling', text: 'Copper and fiber, with the accessories shown on each card.' },
        { title: 'Security', text: 'Firewalls and endpoint protection listed in the catalog.' },
        { title: 'Voice', text: 'IP phones and PBX systems for business lines.' },
        { title: 'Power and racks', text: 'Power and rack hardware where a product is published.' },
        { title: 'An inquiry', text: 'Read the card, then send a message from the contact page.' },
      ],
      showLogos: true,
      logosTitle: 'Brands in the catalog',
      logos: [],
      showLinks: true,
      linksKicker: 'Keep looking',
      linksTitle: 'Where to go next',
      links: [
        { title: 'Products', text: 'The full catalog of networking, cabling and voice equipment.', href: '/products', imageUrl: '', imageAlt: '' },
        { title: 'Services', text: 'Cabling, network design, security and voice work.', href: '/services', imageUrl: '', imageAlt: '' },
        { title: 'Previous work', text: 'Projects and photos already published on the site.', href: '/previous-work', imageUrl: '', imageAlt: '' },
      ],
      showClose: true,
      closeKicker: 'Next step',
      closeTitle: 'Start from the',
      closeAccent: 'product you need',
      closeBody: 'Pick a category, read the card, then send an inquiry. The message is reviewed from the dashboard.',
      closeLabel: 'Send an inquiry',
      closeHref: '/contact',
      closeNote: '',
    };
  }
  return {
    v: 2,
    kicker: 'من نحن',
    headline: 'كتالوج لمعدات',
    headlineAccent: 'الشبكات والأعمال',
    script: 'تصفّح المنتج، ثم أرسل استفسارك.',
    lead: 'الصقر كتالوج لمعدات الشبكات والبنية التحتية: سويتشات، كابلات نحاس وألياف، جدران نارية، واي فاي، راوترات، وسنترالات وهواتف IP. الشراء لا يتم من الصفحة.',
    heroImageUrl: '',
    heroImageAlt: 'معدات شبكات من كتالوج الصقر',
    primaryLabel: 'استعرض المنتجات',
    primaryHref: '/products',
    secondaryLabel: 'تواصل معنا',
    secondaryHref: '/contact',
    showStory: true,
    storyKicker: 'لماذا الصقر',
    storyTitle: 'المنتج واضح',
    storyAccent: 'قبل الاستفسار',
    storyBody: 'الكتالوج يجمع السويتشات والكابلات والحماية والطاقة والاتصالات، فيقدر الزائر يلاقي المنتج قبل ما يرسل رسالة.\n\nكل بطاقة تعرض الملخص والسعر والمواصفات المتاحة. الخطوة التالية استفسار، والشراء لا يتم من الصفحة.',
    storyImageUrl: '',
    storyImageAlt: 'منتج من الكتالوج',
    showStats: true,
    statsKicker: 'بالأرقام',
    statsTitle: 'الموجود',
    statsAccent: 'في الكتالوج',
    statsCtaLabel: 'أرسل استفسارًا',
    statsCtaHref: '/contact',
    stats: [
      { value: '8', label: 'تصنيفات' },
      { value: '16', label: 'منتجًا' },
      { value: '14', label: 'علامة' },
      { value: '5', label: 'خدمات' },
    ],
    showPillars: true,
    pillarsKicker: 'طريقة الاستخدام',
    pillarsTitle: 'تصفح، راجع،',
    pillarsAccent: 'ثم اسأل',
    pillarsIntro: 'ثلاث خطوات من أول تصنيف حتى الرسالة.',
    pillars: [
      { title: 'تصفح', text: 'ابدأ بالتصنيف: شبكات، كابلات، ألياف، حماية، طاقة، ركّات أو اتصالات.' },
      { title: 'راجع البطاقة', text: 'صفحة المنتج تعرض الملخص والسعر والمواصفات المنشورة لهذا الصنف.' },
      { title: 'أرسل استفسارك', text: 'الموقع للعرض والسؤال. الشراء لا يتم من الصفحة.' },
    ],
    showWays: true,
    waysKicker: 'الكتالوج',
    waysTitle: 'ما يمكن',
    waysAccent: 'مراجعته',
    waysIntro: 'خطوط الكتالوج المنشورة حاليًا.',
    ways: [
      { title: 'الشبكات', text: 'سويتشات وراوترات وواي فاي للمكاتب والمواقع.' },
      { title: 'الكابلات', text: 'نحاس وألياف، مع الملحقات الظاهرة على البطاقة.' },
      { title: 'الحماية', text: 'جدران نارية وتأمين الطرفيات الموجود في الكتالوج.' },
      { title: 'الاتصالات', text: 'هواتف IP وسنترالات لخطوط الأعمال.' },
      { title: 'الطاقة والركّات', text: 'معدات التغذية والركّات حين يكون المنتج منشورًا.' },
      { title: 'الاستفسار', text: 'راجع البطاقة ثم أرسل الرسالة من صفحة اتصل بنا.' },
    ],
    showLogos: true,
    logosTitle: 'علامات في الكتالوج',
    logos: [],
    showLinks: true,
    linksKicker: 'متابعة',
    linksTitle: 'إلى أين بعد ذلك',
    links: [
      { title: 'المنتجات', text: 'كتالوج الشبكات والكابلات والحماية والاتصالات.', href: '/products', imageUrl: '', imageAlt: '' },
      { title: 'الخدمات', text: 'تمديد الكابلات، تصميم الشبكة، الحماية والاتصالات.', href: '/services', imageUrl: '', imageAlt: '' },
      { title: 'أعمال سابقة', text: 'مشروعات وصور منشورة على الموقع.', href: '/previous-work', imageUrl: '', imageAlt: '' },
    ],
    showClose: true,
    closeKicker: 'الخطوة التالية',
    closeTitle: 'ابدأ من المنتج',
    closeAccent: 'الذي تحتاجه',
    closeBody: 'اختر التصنيف، راجع البطاقة، ثم أرسل استفسارك. الرسالة تُراجع من لوحة التحكم.',
    closeLabel: 'أرسل استفسارك',
    closeHref: '/contact',
    closeNote: '',
  };
}

export function isAboutPath(value: string) {
  return PATH.test(value.trim());
}

export function safeAboutPath(value: string, fallback: string) {
  const next = value.trim();
  return isAboutPath(next) ? next : fallback;
}

function cut(value: unknown, max: number, fallback: string, trim: boolean) {
  const raw = typeof value === 'string' ? value : fallback;
  return (trim ? raw.trim() : raw).slice(0, max);
}

function flag(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback;
}

function htmlToText(html: string) {
  return html
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function statsOf(value: unknown, fallback: AboutStat[], present: boolean, trim: boolean) {
  if (!present || !Array.isArray(value)) return fallback;
  return value.slice(0, 4).map((item) => {
    const row = item && typeof item === 'object' ? (item as AboutStat) : { value: '', label: '' };
    return { value: cut(row.value, 16, '', trim), label: cut(row.label, 80, '', trim) };
  });
}

function cardsOf(value: unknown, fallback: AboutCard[], present: boolean, max: number, trim: boolean) {
  if (!present || !Array.isArray(value)) return fallback;
  return value.slice(0, max).map((item) => {
    const row = item && typeof item === 'object' ? (item as AboutCard) : { title: '', text: '' };
    return { title: cut(row.title, 80, '', trim), text: cut(row.text, 400, '', trim) };
  });
}

function logosOf(value: unknown, present: boolean, trim: boolean) {
  if (!present || !Array.isArray(value)) return [];
  return value.slice(0, 18).map((item) => {
    const row = item && typeof item === 'object' ? (item as AboutLogo) : { name: '', imageUrl: '', imageAlt: '' };
    return {
      name: cut(row.name, 80, '', trim),
      imageUrl: cut(row.imageUrl, 300, '', trim),
      imageAlt: cut(row.imageAlt, 160, '', trim),
    };
  });
}

function linksOf(value: unknown, fallback: AboutLinkCard[], present: boolean, trim: boolean) {
  if (!present || !Array.isArray(value)) return fallback;
  return value.slice(0, 3).map((item) => {
    const row = item && typeof item === 'object' ? (item as AboutLinkCard) : { title: '', text: '', href: '', imageUrl: '', imageAlt: '' };
    return {
      title: cut(row.title, 80, '', trim),
      text: cut(row.text, 240, '', trim),
      href: cut(row.href, 300, '', trim),
      imageUrl: cut(row.imageUrl, 300, '', trim),
      imageAlt: cut(row.imageAlt, 160, '', trim),
    };
  });
}

function legacyWays(value: { steps?: unknown; stepsTitle?: unknown }, fallback: AboutCard[]) {
  if (!Array.isArray(value.steps)) return fallback;
  return value.steps.slice(0, 6).map((item) => {
    const row = item && typeof item === 'object' ? (item as { title?: unknown; text?: unknown }) : {};
    return { title: cut(row.title, 80, '', false), text: cut(row.text, 400, '', false) };
  });
}

function normalize(source: Partial<AboutPageCopy> & { steps?: unknown; stepsTitle?: unknown }, locale: 'ar' | 'en', trim: boolean): AboutPageCopy {
  const defaults = aboutPageDefaults(locale);
  const legacy = source.v !== 2;
  const waysPresent = !legacy && Array.isArray(source.ways);
  return {
    v: 2,
    kicker: cut(source.kicker, 80, defaults.kicker, trim),
    headline: cut(source.headline, 80, defaults.headline, trim),
    headlineAccent: cut(source.headlineAccent, 80, defaults.headlineAccent, trim),
    script: cut(source.script, 180, defaults.script, trim),
    lead: cut(source.lead, 2000, defaults.lead, trim),
    heroImageUrl: cut(source.heroImageUrl, 300, defaults.heroImageUrl, trim),
    heroImageAlt: cut(source.heroImageAlt, 160, defaults.heroImageAlt, trim),
    primaryLabel: cut(source.primaryLabel, 80, defaults.primaryLabel, trim),
    primaryHref: cut(source.primaryHref, 300, defaults.primaryHref, trim),
    secondaryLabel: cut(source.secondaryLabel, 80, defaults.secondaryLabel, trim),
    secondaryHref: cut(source.secondaryHref, 300, defaults.secondaryHref, trim),
    showStory: flag(source.showStory, defaults.showStory),
    storyKicker: cut(source.storyKicker, 80, defaults.storyKicker, trim),
    storyTitle: cut(source.storyTitle, 80, defaults.storyTitle, trim),
    storyAccent: cut(source.storyAccent, 80, defaults.storyAccent, trim),
    storyBody: cut(source.storyBody, 2000, defaults.storyBody, trim),
    storyImageUrl: cut(source.storyImageUrl, 300, defaults.storyImageUrl, trim),
    storyImageAlt: cut(source.storyImageAlt, 160, defaults.storyImageAlt, trim),
    showStats: flag(source.showStats, defaults.showStats),
    statsKicker: cut(source.statsKicker, 80, defaults.statsKicker, trim),
    statsTitle: cut(source.statsTitle, 80, defaults.statsTitle, trim),
    statsAccent: cut(source.statsAccent, 80, defaults.statsAccent, trim),
    statsCtaLabel: cut(source.statsCtaLabel, 80, defaults.statsCtaLabel, trim),
    statsCtaHref: cut(source.statsCtaHref, 300, defaults.statsCtaHref, trim),
    stats: statsOf(source.stats, defaults.stats, Array.isArray(source.stats), trim),
    showPillars: flag(source.showPillars, defaults.showPillars),
    pillarsKicker: cut(source.pillarsKicker, 80, defaults.pillarsKicker, trim),
    pillarsTitle: cut(source.pillarsTitle, 80, defaults.pillarsTitle, trim),
    pillarsAccent: cut(source.pillarsAccent, 80, defaults.pillarsAccent, trim),
    pillarsIntro: cut(source.pillarsIntro, 240, defaults.pillarsIntro, trim),
    pillars: cardsOf(source.pillars, defaults.pillars, Array.isArray(source.pillars), 3, trim),
    showWays: flag(source.showWays, defaults.showWays),
    waysKicker: cut(source.waysKicker, 80, defaults.waysKicker, trim),
    waysTitle: cut(source.waysTitle, 80, legacy ? cut(source.stepsTitle, 80, defaults.waysTitle, trim) : defaults.waysTitle, trim),
    waysAccent: cut(source.waysAccent, 80, defaults.waysAccent, trim),
    waysIntro: cut(source.waysIntro, 240, defaults.waysIntro, trim),
    ways: waysPresent ? cardsOf(source.ways, defaults.ways, true, 6, trim) : legacyWays(source, defaults.ways),
    showLogos: flag(source.showLogos, defaults.showLogos),
    logosTitle: cut(source.logosTitle, 120, defaults.logosTitle, trim),
    logos: logosOf(source.logos, Array.isArray(source.logos), trim),
    showLinks: flag(source.showLinks, defaults.showLinks),
    linksKicker: cut(source.linksKicker, 80, defaults.linksKicker, trim),
    linksTitle: cut(source.linksTitle, 80, defaults.linksTitle, trim),
    links: linksOf(source.links, defaults.links, Array.isArray(source.links), trim),
    showClose: flag(source.showClose, defaults.showClose),
    closeKicker: cut(source.closeKicker, 80, defaults.closeKicker, trim),
    closeTitle: cut(source.closeTitle, 80, defaults.closeTitle, trim),
    closeAccent: cut(source.closeAccent, 80, defaults.closeAccent, trim),
    closeBody: cut(source.closeBody, 500, defaults.closeBody, trim),
    closeLabel: cut(source.closeLabel, 80, defaults.closeLabel, trim),
    closeHref: cut(source.closeHref, 300, defaults.closeHref, trim),
    closeNote: cut(source.closeNote, 160, defaults.closeNote, trim),
  };
}

export function parseAboutPage(body: string, locale: 'ar' | 'en'): AboutPageCopy {
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    try {
      const value = JSON.parse(trimmed) as Partial<AboutPageCopy>;
      if (value && typeof value === 'object') return normalize(value, locale, false);
    } catch {
      /* Older pages stored HTML in the body. */
    }
  }
  const lead = htmlToText(trimmed);
  return normalize({ v: 2, lead: lead || undefined }, locale, false);
}

export function serializeAboutPage(copy: AboutPageCopy) {
  return JSON.stringify(normalize(copy, 'ar', true));
}

export function aboutPageBody(locale: 'ar' | 'en') {
  return JSON.stringify(aboutPageDefaults(locale));
}

export function aboutPageText(body: string) {
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    try {
      const value = JSON.parse(trimmed) as { lead?: string };
      if (typeof value.lead === 'string') return value.lead.replace(/\s+/g, ' ').trim();
    } catch {
      /* Fall through to HTML text. */
    }
  }
  return htmlToText(trimmed).replace(/\s+/g, ' ').trim();
}
