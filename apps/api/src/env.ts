import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, type AppEnv } from '@alsakr/config';

loadDotenv({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });

let cached: AppEnv | undefined;

export function env(): AppEnv {
  if (!cached) cached = loadEnv();
  return cached;
}

export function setEnvForTests(next: AppEnv): void {
  cached = next;
}
