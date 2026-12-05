import { describe, expect, it } from 'vitest';
import { routing } from './routing';

describe('routing', () => {
  it('uses Arabic as the default locale', () => {
    expect(routing.defaultLocale).toBe('ar');
    expect(routing.locales).toEqual(['ar', 'en']);
    expect(routing.alternateLinks).toBe(false);
  });
});
