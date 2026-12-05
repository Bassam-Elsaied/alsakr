const PLACES: Record<string, { ar: string; en: string }> = {
  Cairo: { ar: 'القاهرة', en: 'Cairo' },
  'October City': { ar: 'مدينة 6 أكتوبر', en: '6th of October' },
  'New Capital': { ar: 'العاصمة الإدارية', en: 'New Capital' },
  Alexandria: { ar: 'الإسكندرية', en: 'Alexandria' },
  'Nasr City': { ar: 'مدينة نصر', en: 'Nasr City' },
  Giza: { ar: 'الجيزة', en: 'Giza' },
};

export function placeLabel(value: string | null | undefined, locale: 'ar' | 'en') {
  const trimmed = value?.trim();
  if (!trimmed) return '';
  return PLACES[trimmed]?.[locale] ?? trimmed;
}
