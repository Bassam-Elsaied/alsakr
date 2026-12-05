import type { Locale } from './schemas.js';

const COPY = {
  ar: {
    invalid_type: 'قيمة غير صالحة',
    too_small: 'القيمة أقصر من المطلوب',
    too_big: 'القيمة أطول من المسموح',
    invalid_format: 'التنسيق غير صالح',
    unrecognized_keys: 'حقل غير مسموح',
    custom: 'قيمة غير صالحة',
    fallback: 'تحقق من الحقول وحاول مرة أخرى',
  },
  en: {
    invalid_type: 'Invalid value',
    too_small: 'Value is too short',
    too_big: 'Value is too long',
    invalid_format: 'Invalid format',
    unrecognized_keys: 'Unknown field',
    custom: 'Invalid value',
    fallback: 'Check the fields and try again',
  },
} as const;

export function validationMessage(locale: Locale, code: string): string {
  const table = COPY[locale];
  if (code in table) return table[code as keyof typeof table];
  return table.fallback;
}
