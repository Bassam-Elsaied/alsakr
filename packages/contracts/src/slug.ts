const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'ar',
  'en',
  'media',
  'preview',
  'internal',
  'health',
  'socket.io',
]);

export function normalizeSlug(input: string): string {
  return input
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isSafeSlug(slug: string): boolean {
  if (!slug || slug.length > 160) return false;
  if (RESERVED_SLUGS.has(slug)) return false;
  return /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(slug);
}
