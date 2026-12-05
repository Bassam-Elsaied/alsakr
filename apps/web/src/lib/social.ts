export const SOCIAL_NETWORKS = [
  { id: 'whatsapp', ar: 'واتساب', en: 'WhatsApp' },
  { id: 'facebook', ar: 'فيسبوك', en: 'Facebook' },
  { id: 'youtube', ar: 'يوتيوب', en: 'YouTube' },
  { id: 'instagram', ar: 'إنستغرام', en: 'Instagram' },
  { id: 'linkedin', ar: 'لينكدإن', en: 'LinkedIn' },
  { id: 'tiktok', ar: 'تيك توك', en: 'TikTok' },
  { id: 'x', ar: 'إكس', en: 'X' },
  { id: 'telegram', ar: 'تيليجرام', en: 'Telegram' },
  { id: 'snapchat', ar: 'سناب شات', en: 'Snapchat' },
] as const;

const ALIASES: Record<string, string> = {
  whatsapp: 'whatsapp',
  wa: 'whatsapp',
  واتساب: 'whatsapp',
  واتس: 'whatsapp',
  'واتس اب': 'whatsapp',
  facebook: 'facebook',
  fb: 'facebook',
  فيسبوك: 'facebook',
  'فيس بوك': 'facebook',
  youtube: 'youtube',
  'you tube': 'youtube',
  يوتيوب: 'youtube',
  instagram: 'instagram',
  ig: 'instagram',
  انستغرام: 'instagram',
  إنستغرام: 'instagram',
  انستا: 'instagram',
  إنستا: 'instagram',
  linkedin: 'linkedin',
  لينكدإن: 'linkedin',
  'لينكد ان': 'linkedin',
  tiktok: 'tiktok',
  'تيك توك': 'tiktok',
  تيكتوك: 'tiktok',
  x: 'x',
  twitter: 'x',
  تويتر: 'x',
  إكس: 'x',
  telegram: 'telegram',
  تيليجرام: 'telegram',
  تليجرام: 'telegram',
  snapchat: 'snapchat',
  snap: 'snapchat',
  سناب: 'snapchat',
  'سناب شات': 'snapchat',
};

export function canonicalNetwork(value: string) {
  const trimmed = value.trim();
  return ALIASES[trimmed.toLowerCase()] ?? ALIASES[trimmed] ?? trimmed;
}

export function isPresetNetwork(value: string) {
  const id = canonicalNetwork(value);
  return SOCIAL_NETWORKS.some((item) => item.id === id);
}

export function socialLabel(value: string, locale: 'ar' | 'en') {
  const id = canonicalNetwork(value);
  const preset = SOCIAL_NETWORKS.find((item) => item.id === id);
  if (!preset) return value.trim();
  return locale === 'ar' ? preset.ar : preset.en;
}

export function normalizeSocialUrl(network: string, raw: string) {
  const value = raw.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (canonicalNetwork(network) === 'whatsapp') {
    const digits = value.replace(/[^\d]/g, '');
    if (digits.length >= 8) return `https://wa.me/${digits}`;
  }
  if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(value)) return `https://${value}`;
  return value;
}

export function whatsappHref(value: string) {
  const url = normalizeSocialUrl('whatsapp', value);
  try {
    return new URL(url).toString();
  } catch {
    return '';
  }
}
