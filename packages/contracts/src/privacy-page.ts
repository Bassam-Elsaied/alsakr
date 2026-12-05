export type PrivacyCard = { title: string; text: string };
export type PrivacySection = { title: string; body: string; items: string[]; shown: boolean };

export type PrivacyPageCopy = {
  v: 1;
  kicker: string;
  headline: string;
  headlineAccent: string;
  lead: string;
  showUpdated: boolean;
  updatedLabel: string;
  updated: string;
  showPromises: boolean;
  promises: PrivacyCard[];
  showToc: boolean;
  tocLabel: string;
  sections: PrivacySection[];
  showClose: boolean;
  closeKicker: string;
  closeTitle: string;
  closeBody: string;
  closeLabel: string;
  closeHref: string;
  closeWhatsappLabel: string;
};

function cut(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cardsOf(value: unknown, fallback: PrivacyCard[]) {
  if (!Array.isArray(value)) return fallback;
  return value.slice(0, 4).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<PrivacyCard>;
    return [{ title: cut(row.title, 80), text: cut(row.text, 400) }];
  });
}

function sectionsOf(value: unknown, fallback: PrivacySection[]) {
  if (!Array.isArray(value)) return fallback;
  return value.slice(0, 14).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<PrivacySection>;
    const items = Array.isArray(row.items)
      ? row.items.flatMap((entry) => (typeof entry === 'string' ? [entry.trim().slice(0, 240)] : [])).slice(0, 8)
      : [];
    return [{
      title: cut(row.title, 120),
      body: typeof row.body === 'string' ? row.body.slice(0, 1200) : '',
      items,
      shown: row.shown !== false,
    }];
  });
}

function arabic(): PrivacyPageCopy {
  return {
    v: 1,
    kicker: 'الخصوصية',
    headline: 'سياسة',
    headlineAccent: 'الخصوصية',
    lead: 'توضح هذه الصفحة ما يجمعه الموقع عندما تتصفح الكتالوج أو ترسل استفسارًا، وكيف يُستخدم، وما الذي يمكنك طلبه. لا يوجد شراء من الموقع.',
    showUpdated: true,
    updatedLabel: 'آخر تحديث',
    updated: '3 ديسمبر 2026',
    showPromises: true,
    promises: [
      { title: 'لا نبيع بياناتك', text: 'الاسم ووسيلة التواصل ونص الرسالة تُستخدم للرد على الاستفسار. لا نبيعها.' },
      { title: 'ما يلزم للاستفسار', text: 'نطلب الاسم، ووسيلة التواصل، والموضوع، ونص الرسالة. التصفح لا يطلب حسابًا.' },
      { title: 'يمكنك طلب الحذف', text: 'من صفحة التواصل تستطيع طلب تصحيح رسالة أو حذفها، ونراجع الطلب من لوحة التحكم.' },
    ],
    showToc: true,
    tocLabel: 'في هذه الصفحة',
    sections: [
      {
        title: 'المقدمة',
        body: 'مرحبًا بك في موقع الصقر. هذه الصفحة تصف ما يفعله الموقع فعليًا عند إرسال استفسار أو فتح المحادثة.\n\nقراءة الموقع تعني أنك اطلعت على هذا التوضيح. النص يصف التشغيل الحالي، وليس استشارة قانونية.',
        items: [],
        shown: true,
      },
      {
        title: 'ما الذي نجمعه',
        body: 'لا نطلب رقم بطاقة، ولا ننفذ شراءً من الموقع.',
        items: [
          'ما تكتبه أنت: الاسم، ووسيلة التواصل، والموضوع، ونص الرسالة، ولغة الصفحة.',
          'المحادثة: إذا فتحتها، تُحفظ الرسائل حتى يتم الرد عليها.',
          'للحد من الإرسال المتكرر يُحفظ مع الرسالة شكل مشفّر من عنوان الاتصال، ولا يُعرض في صفحات الموقع.',
        ],
        shown: true,
      },
      {
        title: 'كيف نستخدم المعلومات',
        body: 'نستخدم ما يصلنا لكي نرد على الاستفسار ونحمي النموذج.',
        items: [
          'نقرأ الرسالة ونرد على الوسيلة التي كتبتها.',
          'تظهر الرسالة في لوحة التحكم لمن يتابع الطلبات.',
          'نحد من الإرسال الآلي المتكرر.',
        ],
        shown: true,
      },
      {
        title: 'مع من تُشارك',
        body: 'لا نبيع بياناتك. قد تصل المعلومات إلى من يحتاجها لتشغيل الصفحة.',
        items: [
          'من يدخل لوحة التحكم لمراجعة الرسائل.',
          'خدمة فحص النموذج، إن كانت مفعّلة، وبالقدر اللازم لفحص الإرسال.',
          'جهة تطلب البيان بموجب إجراء نظامي صحيح.',
        ],
        shown: true,
      },
      {
        title: 'ملفات الارتباط',
        body: 'قد يضع الموقع ملف ارتباط حتى تستمر المحادثة إن فتحتها. المتصفح قد يتذكر أن نافذتها كانت مفتوحة.\n\nيمكنك إيقاف ملفات الارتباط من إعدادات المتصفح. الكتالوج يبقى متاحًا، وقد لا تستمر المحادثة بنفس الجلسة.',
        items: [],
        shown: true,
      },
      {
        title: 'مدة الاحتفاظ',
        body: 'تبقى رسالة الاستفسار في لوحة التحكم إلى أن يحذفها أحد المسؤولين. بعد الحذف لا تبقى في قائمة الرسائل.\n\nمحادثة الموقع تبقى مرتبطة بجلسة الزائر إلى أن تُغلق أو تنتهي.',
        items: [],
        shown: true,
      },
      {
        title: 'خياراتك',
        body: 'من صفحة التواصل يمكنك أن تطلب:',
        items: [
          'تصحيح الاسم أو وسيلة التواصل في رسالة أرسلتها.',
          'حذف الرسالة من لوحة التحكم.',
          'التوقف عن أي مراسلة لا تريدها.',
        ],
        shown: true,
      },
      {
        title: 'الحماية',
        body: 'الدخول إلى لوحة التحكم مخصص للمسؤولين. لا توجد وسيلة نقل عبر الإنترنت مضمونة بالكامل، ونراجع الرسائل من داخل اللوحة.',
        items: [],
        shown: true,
      },
      {
        title: 'روابط خارج الموقع',
        body: 'قد تظهر روابط لحسابات أو مواقع أخرى. هذه الصفحة لا تغطي تلك المواقع، وممارساتها تخصها.',
        items: [],
        shown: true,
      },
      {
        title: 'من هم دون 18 عامًا',
        body: 'الموقع لتصفح الكتالوج وإرسال استفسار عن منتج أو خدمة. لا نطلب العمر، ولا نجمع عن قصد معلومات من الأطفال. إذا وصلت رسالة تخص طفلًا، اكتب لنا لنحذفها.',
        items: [],
        shown: true,
      },
      {
        title: 'تغيير هذه الصفحة',
        body: 'قد نعدّل هذا النص. بعد نشر النسخة الجديدة يظهر تاريخ التحديث في أعلى الصفحة.',
        items: [],
        shown: true,
      },
      {
        title: 'التواصل',
        body: 'أي سؤال عن هذه الصفحة يُرسل من صفحة التواصل، ويظهر في لوحة التحكم مع الاسم ووسيلة التواصل التي كتبتها.',
        items: [],
        shown: true,
      },
    ],
    showClose: true,
    closeKicker: 'رسالتك',
    closeTitle: 'سؤال عن هذه الصفحة',
    closeBody: 'اكتب من صفحة التواصل. نقرأ الرسالة من لوحة التحكم، ونرد على الوسيلة التي تتركها.',
    closeLabel: 'أرسل رسالة',
    closeHref: '/contact',
    closeWhatsappLabel: 'راسلنا على واتساب',
  };
}

function english(): PrivacyPageCopy {
  return {
    v: 1,
    kicker: 'Privacy',
    headline: 'Privacy',
    headlineAccent: 'policy',
    lead: 'This page explains what the site collects when you browse the catalog or send an enquiry, how that information is used, and what you can ask for. There is no checkout.',
    showUpdated: true,
    updatedLabel: 'Last updated',
    updated: '3 December 2026',
    showPromises: true,
    promises: [
      { title: 'We do not sell your data', text: 'Your name, contact method, and message are used to answer the enquiry. They are not sold.' },
      { title: 'Only what the enquiry needs', text: 'We ask for a name, a contact method, a subject, and the message. Browsing does not require an account.' },
      { title: 'You can ask for deletion', text: 'From the contact page you can ask for a message to be corrected or deleted. The request is reviewed in the dashboard.' },
    ],
    showToc: true,
    tocLabel: 'On this page',
    sections: [
      {
        title: 'Introduction',
        body: 'Welcome to the ALSAKR website. This page describes what the site actually does when you send an enquiry or open the chat.\n\nUsing the site means you have read this notice. The text describes the current operation. It is not legal advice.',
        items: [],
        shown: true,
      },
      {
        title: 'Information we collect',
        body: 'We do not ask for a card number, and the site does not take a purchase.',
        items: [
          'What you write: name, contact method, subject, message, and the page language.',
          'Chat: if you open it, the messages are kept until they are answered.',
          'To limit repeated sending, a hashed form of the connection address is stored with the message. It is not shown on the public pages.',
        ],
        shown: true,
      },
      {
        title: 'How we use it',
        body: 'We use what arrives so we can answer the enquiry and protect the form.',
        items: [
          'We read the message and reply on the method you wrote.',
          'The message appears in the dashboard for the people who follow enquiries.',
          'We limit repeated automatic sending.',
        ],
        shown: true,
      },
      {
        title: 'Who receives it',
        body: 'We do not sell your data. It may reach the people and services needed to run the page.',
        items: [
          'Someone signed in to the dashboard to review messages.',
          'A form-check service, if one is turned on, and only as far as the check needs.',
          'An authority that requests the record through a valid legal process.',
        ],
        shown: true,
      },
      {
        title: 'Cookies',
        body: 'The site may store a cookie so a chat you opened can continue. The browser may also remember that the chat window was open.\n\nYou can block cookies in the browser. The catalog still opens. The chat may not continue in the same session.',
        items: [],
        shown: true,
      },
      {
        title: 'How long we keep it',
        body: 'An enquiry stays in the dashboard until a staff member deletes it. After deletion it is no longer in the message list.\n\nA chat stays tied to the visitor session until it is closed or it ends.',
        items: [],
        shown: true,
      },
      {
        title: 'Your choices',
        body: 'From the contact page you can ask us to:',
        items: [
          'Correct the name or contact method on a message you sent.',
          'Delete that message from the dashboard.',
          'Stop any message you do not want.',
        ],
        shown: true,
      },
      {
        title: 'Security',
        body: 'The dashboard is limited to staff. No method of sending information over the internet is completely secure. Messages are reviewed from inside the dashboard.',
        items: [],
        shown: true,
      },
      {
        title: 'Links away from the site',
        body: 'The site may link to other accounts or websites. This page does not cover those sites, and their practices are their own.',
        items: [],
        shown: true,
      },
      {
        title: 'People under 18',
        body: 'The site is for browsing the catalog and asking about a product or service. We do not ask for an age, and we do not knowingly collect information from children. If a message concerns a child, write to us and we will delete it.',
        items: [],
        shown: true,
      },
      {
        title: 'Changes to this page',
        body: 'We may revise this text. After the new version is published, the update date appears at the top of the page.',
        items: [],
        shown: true,
      },
      {
        title: 'Contact',
        body: 'A question about this page is sent from the contact page. It appears in the dashboard with the name and contact method you wrote.',
        items: [],
        shown: true,
      },
    ],
    showClose: true,
    closeKicker: 'Your message',
    closeTitle: 'A question about this page',
    closeBody: 'Write from the contact page. We read the message in the dashboard and reply on the method you leave.',
    closeLabel: 'Send a message',
    closeHref: '/contact',
    closeWhatsappLabel: 'Message us on WhatsApp',
  };
}

export function privacyPageDefaults(locale: 'ar' | 'en'): PrivacyPageCopy {
  return locale === 'en' ? english() : arabic();
}

export function parsePrivacyPage(body: string, locale: 'ar' | 'en'): PrivacyPageCopy {
  const defaults = privacyPageDefaults(locale);
  const trimmed = body.trim();
  if (!trimmed.startsWith('{')) return defaults;
  try {
    const value = JSON.parse(trimmed) as Partial<PrivacyPageCopy>;
    if (!value || typeof value !== 'object' || (value.v !== 1 && !Array.isArray(value.sections))) return defaults;
    return {
      v: 1,
      kicker: cut(value.kicker, 80),
      headline: cut(value.headline, 80),
      headlineAccent: cut(value.headlineAccent, 80),
      lead: typeof value.lead === 'string' ? value.lead.slice(0, 2000) : defaults.lead,
      showUpdated: typeof value.showUpdated === 'boolean' ? value.showUpdated : defaults.showUpdated,
      updatedLabel: cut(value.updatedLabel, 40),
      updated: cut(value.updated, 40),
      showPromises: typeof value.showPromises === 'boolean' ? value.showPromises : defaults.showPromises,
      promises: cardsOf(value.promises, defaults.promises),
      showToc: typeof value.showToc === 'boolean' ? value.showToc : defaults.showToc,
      tocLabel: cut(value.tocLabel, 40),
      sections: sectionsOf(value.sections, defaults.sections),
      showClose: typeof value.showClose === 'boolean' ? value.showClose : defaults.showClose,
      closeKicker: cut(value.closeKicker, 80),
      closeTitle: cut(value.closeTitle, 80),
      closeBody: typeof value.closeBody === 'string' ? value.closeBody.slice(0, 600) : defaults.closeBody,
      closeLabel: cut(value.closeLabel, 40),
      closeHref: cut(value.closeHref, 300),
      closeWhatsappLabel: cut(value.closeWhatsappLabel, 40),
    };
  } catch {
    return defaults;
  }
}

export function serializePrivacyPage(copy: PrivacyPageCopy) {
  return JSON.stringify({
    v: 1,
    kicker: copy.kicker.trim().slice(0, 80),
    headline: copy.headline.trim().slice(0, 80),
    headlineAccent: copy.headlineAccent.trim().slice(0, 80),
    lead: copy.lead.slice(0, 2000),
    showUpdated: copy.showUpdated,
    updatedLabel: copy.updatedLabel.trim().slice(0, 40),
    updated: copy.updated.trim().slice(0, 40),
    showPromises: copy.showPromises,
    promises: copy.promises.slice(0, 4).map((item) => ({ title: item.title.trim().slice(0, 80), text: item.text.trim().slice(0, 400) })),
    showToc: copy.showToc,
    tocLabel: copy.tocLabel.trim().slice(0, 40),
    sections: copy.sections.slice(0, 14).map((item) => ({
      title: item.title.trim().slice(0, 120),
      body: item.body.slice(0, 1200),
      items: item.items.slice(0, 8).map((entry) => entry.trim().slice(0, 240)),
      shown: item.shown !== false,
    })),
    showClose: copy.showClose,
    closeKicker: copy.closeKicker.trim().slice(0, 80),
    closeTitle: copy.closeTitle.trim().slice(0, 80),
    closeBody: copy.closeBody.slice(0, 600),
    closeLabel: copy.closeLabel.trim().slice(0, 40),
    closeHref: copy.closeHref.trim().slice(0, 300),
    closeWhatsappLabel: copy.closeWhatsappLabel.trim().slice(0, 40),
  });
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] as const;
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

function monthIndex(token: string) {
  const folded = token.normalize('NFKC').replace(/[أإآ]/g, 'ا');
  const arabic = AR_MONTHS.findIndex((name) => name.replace(/[أإآ]/g, 'ا') === folded);
  if (arabic >= 0) return arabic;
  return EN_MONTHS.findIndex((name) => name.toLowerCase() === token.toLowerCase());
}

function isoDate(year: number, month: number, day: number) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function privacyDateIso(value: string) {
  const trimmed = value.trim();
  const direct = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (direct) return isoDate(Number(direct[1]), Number(direct[2]), Number(direct[3]));
  const parts = trimmed.replace(/[,،]/g, ' ').split(/\s+/).filter(Boolean);
  const month = parts.map(monthIndex).find((index) => index >= 0);
  const numbers = parts.flatMap((part) => (/^\d{1,4}$/.test(part) ? [Number(part)] : []));
  const year = numbers.find((item) => item >= 1900);
  const day = numbers.find((item) => item >= 1 && item <= 31);
  if (month === undefined || !year || !day) return '';
  return isoDate(year, month + 1, day);
}

export function formatPrivacyDate(value: string, locale: 'ar' | 'en') {
  const iso = privacyDateIso(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const month = locale === 'ar' ? AR_MONTHS[Number(match[2]) - 1] : EN_MONTHS[Number(match[2]) - 1];
  return `${Number(match[3])} ${month} ${match[1]}`;
}
