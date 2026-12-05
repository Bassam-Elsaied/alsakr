import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const rootEnv = path.join(process.cwd(), '../../.env');
if (existsSync(rootEnv)) {
  for (const line of readFileSync(rootEnv, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 1) continue;
    const key = trimmed.slice(0, index).trim();
    if (process.env[key] === undefined) process.env[key] = trimmed.slice(index + 1).trim();
  }
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const api = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001';

if (process.env.APP_ENV === 'production') {
  const base = process.env.PUBLIC_BASE_URL ?? '';
  let origin: URL;
  try {
    origin = new URL(base);
  } catch {
    throw new Error('Production builds require PUBLIC_BASE_URL to be an https origin');
  }
  const pathName = origin.pathname === '/' ? '' : origin.pathname;
  if (origin.protocol !== 'https:' || pathName !== '') {
    throw new Error('Production builds require PUBLIC_BASE_URL to be an https origin');
  }
}

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  env: {
    NEXT_PUBLIC_REALTIME_ORIGIN:
      process.env.NEXT_PUBLIC_REALTIME_ORIGIN ??
      (process.env.APP_ENV === 'production' ? '' : 'http://localhost:3001'),
  },
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` },
      { source: '/socket.io/:path*', destination: `${api}/socket.io/:path*` },
      { source: '/media/:path*', destination: `${api}/media/:path*` },
      { source: '/health/:path*', destination: `${api}/health/:path*` },
    ];
  },
  async headers() {
    const shared = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ];
    return [
      { source: '/:path*', headers: shared },
      {
        source: '/:locale/admin/:path*',
        headers: [...shared, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
