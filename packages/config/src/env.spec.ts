import { describe, expect, it } from 'vitest';
import { loadEnv } from './index.js';

const base = {
  PUBLIC_BASE_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://alsakr:alsakr@127.0.0.1:5432/alsakr',
  REDIS_URL: 'redis://127.0.0.1:6379',
  SESSION_SECRET: 's'.repeat(32),
  CSRF_SECRET: 'c'.repeat(32),
  INTERNAL_REVALIDATE_SECRET: 'r'.repeat(32),
};

describe('loadEnv', () => {
  it('defaults currency to EGP and keeps secrets required', () => {
    const env = loadEnv(base);
    expect(env.DEFAULT_CURRENCY).toBe('EGP');
    expect(env.COMPANY_TIMEZONE).toBe('Africa/Cairo');
    expect(env.COOKIE_SECURE).toBe(false);
  });

  it('rejects a partial SMTP configuration without printing values', () => {
    expect(() => loadEnv({ ...base, SMTP_HOST: 'smtp.example.com' })).toThrow(/SMTP_HOST/);
  });

  it('rejects insecure production cookies', () => {
    expect(() =>
      loadEnv({
        ...base,
        APP_ENV: 'production',
        PUBLIC_BASE_URL: 'https://alsakrtech.com',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('rejects a non-https public origin in production', () => {
    expect(() =>
      loadEnv({
        ...base,
        APP_ENV: 'production',
        PUBLIC_BASE_URL: 'http://alsakrtech.com',
        COOKIE_SECURE: 'true',
      }),
    ).toThrow(/PUBLIC_BASE_URL/);
  });

  it('rejects a production origin that includes a path', () => {
    expect(() =>
      loadEnv({
        ...base,
        APP_ENV: 'production',
        PUBLIC_BASE_URL: 'https://alsakrtech.com/ar',
        COOKIE_SECURE: 'true',
      }),
    ).toThrow(/PUBLIC_BASE_URL/);
  });

  it('accepts the production site origin', () => {
    const env = loadEnv({
      ...base,
      APP_ENV: 'production',
      PUBLIC_BASE_URL: 'https://alsakrtech.com',
      COOKIE_SECURE: 'true',
    });
    expect(env.PUBLIC_BASE_URL).toBe('https://alsakrtech.com');
    expect(env.COOKIE_SECURE).toBe(true);
  });
});
