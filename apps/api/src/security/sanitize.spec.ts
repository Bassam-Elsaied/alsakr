import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from './sanitize.js';

describe('sanitizeRichText', () => {
  it('removes scripts and javascript links', () => {
    const clean = sanitizeRichText(
      '<p>Hello</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>',
    );
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('Hello');
  });
});
