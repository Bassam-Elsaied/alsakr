import { describe, expect, it } from 'vitest';
import { createProductSchema } from './schemas.js';
import { formatPrice } from './price.js';
import { hasPermissions } from './permissions.js';
import { normalizeSlug } from './slug.js';

describe('contracts', () => {
  it('rejects unknown product fields and defaults currency to EGP', () => {
    const parsed = createProductSchema.parse({
      translations: [
        {
          locale: 'ar',
          slug: 'منتج تجريبي',
          name: 'منتج تجريبي',
          description: 'وصف',
        },
      ],
    });
    expect(parsed.currency).toBe('EGP');
    expect(parsed.translations[0]?.slug).toBe('منتج-تجريبي');
    expect(() =>
      createProductSchema.parse({
        cart: true,
        translations: parsed.translations,
      }),
    ).toThrow();
  });

  it('formats EGP with Latin digits', () => {
    expect(formatPrice('100.00', 'EGP', 'ar')).toContain('100');
    expect(formatPrice('100.00', 'EGP', 'ar')).not.toContain('100.00');
    expect(formatPrice('100.50', 'EGP', 'en')).toContain('100.5');
    expect(formatPrice('100.50', 'EGP', 'en')).not.toContain('100.50');
  });

  it('checks permissions by exact key', () => {
    expect(hasPermissions(['chat.view'], ['chat.reply'])).toBe(false);
    expect(hasPermissions(['content.edit', 'content.publish'], ['content.publish'])).toBe(true);
  });

  it('normalizes mixed Arabic and spaces', () => {
    expect(normalizeSlug('  منتج   تجريبي  ')).toBe('منتج-تجريبي');
  });
});
