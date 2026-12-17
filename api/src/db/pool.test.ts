import { describe, expect, it } from 'vitest';
import { loadEnv } from '../config/env.js';
import { buildPoolConfig } from './pool.js';

describe('buildPoolConfig', () => {
  it('adds the pool, timeouts and app name to the connection and drops unset options', () => {
    const env = loadEnv({
      CORS_ORIGINS: 'http://localhost:5173',
      SESSION_SECRET: 'test-secret-with-at-least-32-characters!!',
      FILE_API_URL: 'http://files.test/api/archivo/v2',
      FILE_API_KEY: 'test-file-api-key-with-32-characters!!',
      CONECTION_STRING: 'Server=srv;Database=outsourcing;User ID=u;Password=p',
      DB_POOL_MAX: '5',
    });
    const config = buildPoolConfig(env);
    expect(config).toMatchObject({
      server: 'srv',
      database: 'outsourcing',
      connectionTimeout: 15000,
      requestTimeout: 30000,
      pool: { min: 0, max: 5 },
      // dd/mm/aaaa, as the ASP session in Spanish.
      options: { appName: 'tramita-outsourcing-api', dateFormat: 'dmy' },
    });
    // Not in the string: left to the driver default (encrypted).
    expect(config.options).not.toHaveProperty('encrypt');
  });
});
