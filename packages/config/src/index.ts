import { z } from 'zod';

const optionalText = z.string().min(1).optional();

export const envSchema = z.object({
  APP_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PUBLIC_BASE_URL: z.url(),
  API_INTERNAL_URL: z.url().default('http://127.0.0.1:3001'),
  WEB_INTERNAL_URL: z.url().default('http://127.0.0.1:3000'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  CSRF_SECRET: z.string().min(32),
  INTERNAL_REVALIDATE_SECRET: z.string().min(32),
  MEDIA_ROOT: z.string().min(1).default('./data/media'),
  COMPANY_TIMEZONE: z.string().min(1).default('Africa/Cairo'),
  DEFAULT_CURRENCY: z.string().regex(/^[A-Z]{3}$/).default('EGP'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  MFA_REQUIRED_FOR_PRIVILEGED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  TURNSTILE_SITE_KEY: optionalText,
  TURNSTILE_SECRET: optionalText,
  SMTP_HOST: optionalText,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: optionalText,
  SMTP_PASS: optionalText,
  SMTP_FROM: optionalText,
  BOOTSTRAP_ADMIN_EMAIL: z.email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).max(200).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

const OPTIONAL_KEYS = [
  'TURNSTILE_SITE_KEY',
  'TURNSTILE_SECRET',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'BOOTSTRAP_ADMIN_EMAIL',
  'BOOTSTRAP_ADMIN_PASSWORD',
] as const;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const input: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== 'string') continue;
    if (value.trim() === '' && OPTIONAL_KEYS.includes(key as (typeof OPTIONAL_KEYS)[number])) {
      continue;
    }
    input[key] = value;
  }

  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => issue.path.join('.') || 'environment')
      .join(', ');
    throw new Error(`Invalid environment: ${fields}`);
  }

  try {
    Intl.DateTimeFormat('en-US', { timeZone: parsed.data.COMPANY_TIMEZONE });
  } catch {
    throw new Error('Invalid environment: COMPANY_TIMEZONE');
  }

  if (parsed.data.APP_ENV === 'production') {
    assertProductionOrigin(parsed.data.PUBLIC_BASE_URL);
    if (!parsed.data.COOKIE_SECURE) {
      throw new Error('COOKIE_SECURE must be true when APP_ENV is production');
    }
  }

  const smtpValues = [
    parsed.data.SMTP_HOST,
    parsed.data.SMTP_PORT,
    parsed.data.SMTP_FROM,
  ];
  const smtpSet = smtpValues.filter((value) => value !== undefined).length;
  if (smtpSet > 0 && smtpSet < smtpValues.length) {
    throw new Error('SMTP_HOST, SMTP_PORT, and SMTP_FROM must be set together');
  }

  const turnstileSet = [parsed.data.TURNSTILE_SITE_KEY, parsed.data.TURNSTILE_SECRET].filter(
    (value) => value !== undefined,
  ).length;
  if (turnstileSet === 1) {
    throw new Error('TURNSTILE_SITE_KEY and TURNSTILE_SECRET must be set together');
  }

  return parsed.data;
}

function assertProductionOrigin(value: string): void {
  let origin: URL;
  try {
    origin = new URL(value);
  } catch {
    throw new Error('PUBLIC_BASE_URL must be an https origin when APP_ENV is production');
  }
  const path = origin.pathname === '/' ? '' : origin.pathname;
  const host = origin.hostname.replace(/^\[|\]$/g, '');
  if (
    origin.protocol !== 'https:' ||
    origin.username !== '' ||
    origin.password !== '' ||
    origin.search !== '' ||
    origin.hash !== '' ||
    path !== '' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1'
  ) {
    throw new Error('PUBLIC_BASE_URL must be an https origin when APP_ENV is production');
  }
}

export function smtpConfigured(env: AppEnv): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_FROM);
}

export function turnstileConfigured(env: AppEnv): boolean {
  return Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET);
}
