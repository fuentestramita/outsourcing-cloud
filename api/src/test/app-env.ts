import type { AppDeps } from '../app.js';

export const testEnv: AppDeps['env'] = {
  CORS_ORIGINS: ['http://app.test'],
  TRUST_PROXY_HOPS: 0,
  SESSION_SECRET: 'test-secret-with-at-least-32-characters!!',
  SESSION_IDLE_MINUTES: 30,
  SESSION_MAX_HOURS: 12,
  COOKIE_SECURE: true,
  FILE_API_URL: 'http://files.test/api/archivo/v2',
  FILE_API_KEY: 'test-file-api-key-with-32-characters!!',
  FILE_API_TIMEOUT_MS: 15000,
  FILE_URL_TTL_SECONDS: 60,
};
