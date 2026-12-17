import { describe, expect, it } from 'vitest';
import { EnvValidationError, loadEnv } from './env.js';

const base = {
  CORS_ORIGINS: 'http://localhost:5173',
  SESSION_SECRET: 'test-secret-with-at-least-32-characters!!',
  FILE_API_URL: 'http://files.test/api/archivo/v2/',
  FILE_API_KEY: 'test-file-api-key-with-32-characters!!',
};
const httpsFiles = { FILE_API_URL: 'https://files.test/api/archivo/v2' };
const dbVars = {
  DB_SERVER: 'localhost',
  DB_NAME: 'outsourcing',
  DB_USER: 'tramita_api',
  DB_PASSWORD: 'secret',
};
const azureString =
  'Server=tcp:srv.database.windows.net,1433;Initial Catalog=outsourcing;User ID=api;Password=p4ss;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;';

function issuesOf(source: NodeJS.ProcessEnv): string[] {
  try {
    loadEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error.issues;
    throw error;
  }
  return [];
}

describe('loadEnv', () => {
  it('applies defaults and parses lists', () => {
    const env = loadEnv({ ...base, ...dbVars, CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });

  it('rejects a CORS origin that is not a URL', () => {
    expect(issuesOf({ ...dbVars, CORS_ORIGINS: '*' })[0]).toMatch(/^CORS_ORIGINS/);
  });

  describe('database from CONECTION_STRING', () => {
    it('reads server, database, credentials and encryption from the string', () => {
      const { database } = loadEnv({ ...base, CONECTION_STRING: azureString });
      expect(database).toMatchObject({
        server: 'srv.database.windows.net',
        port: 1433,
        database: 'outsourcing',
        user: 'api',
        password: 'p4ss',
        connectionTimeout: 30000,
        options: { encrypt: true, trustServerCertificate: false },
      });
    });

    it('takes precedence over the DB_* variables', () => {
      const { database } = loadEnv({ ...base, ...dbVars, CONECTION_STRING: azureString });
      expect(database.server).toBe('srv.database.windows.net');
    });

    it('accepts the names Azure App Service gives to connection strings', () => {
      const { database } = loadEnv({ ...base, SQLAZURECONNSTR_CONECTION_STRING: azureString });
      expect(database.database).toBe('outsourcing');
    });

    it('understands the local server and named instances used by the ASP', () => {
      const { database } = loadEnv({
        ...base,
        CONECTION_STRING:
          'Data Source=(local)\\SQLEXPRESS;Initial Catalog=outsourcing;User Id=u;Password=p',
      });
      expect(database).toMatchObject({
        server: 'localhost',
        options: { instanceName: 'SQLEXPRESS' },
      });
    });

    it('reports what is missing without revealing the string', () => {
      const issues = issuesOf({ ...base, CONECTION_STRING: 'Server=srv;Password=topsecret' });
      expect(issues.join()).toMatch(
        /CONECTION_STRING: missing Database\/Initial Catalog, User ID and Password/,
      );
      expect(issues.join()).not.toContain('topsecret');
    });

    it('forbids disabling encryption or trusting the certificate in production', () => {
      const noEncrypt = azureString.replace('Encrypt=True', 'Encrypt=False');
      expect(
        issuesOf({ ...base, NODE_ENV: 'production', CONECTION_STRING: noEncrypt }).join(),
      ).toMatch(/encryption must be enabled/);
      const trust = azureString.replace(
        'TrustServerCertificate=False',
        'TrustServerCertificate=True',
      );
      expect(issuesOf({ ...base, NODE_ENV: 'production', CONECTION_STRING: trust }).join()).toMatch(
        /certificate/,
      );
      expect(() =>
        loadEnv({ ...base, ...httpsFiles, NODE_ENV: 'production', CONECTION_STRING: azureString }),
      ).not.toThrow();
    });
  });

  describe('database from DB_* variables', () => {
    it('builds the connection with secure defaults', () => {
      const { database } = loadEnv({ ...base, ...dbVars });
      expect(database).toMatchObject({
        server: 'localhost',
        port: 1433,
        database: 'outsourcing',
        options: { encrypt: true, trustServerCertificate: false },
      });
    });

    it('lists every missing variable when there is no connection string', () => {
      const issues = issuesOf({});
      for (const name of ['CORS_ORIGINS', 'DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
        expect(issues.some((issue) => issue.startsWith(name))).toBe(true);
      }
    });

    it('forbids trusting the certificate or disabling encryption in production', () => {
      expect(
        issuesOf({
          ...base,
          ...dbVars,
          NODE_ENV: 'production',
          DB_TRUST_SERVER_CERT: 'true',
        }).join(),
      ).toMatch(/certificate/);
      expect(
        issuesOf({ ...base, ...dbVars, NODE_ENV: 'production', DB_ENCRYPT: 'false' }).join(),
      ).toMatch(/encryption/);
    });

    it('rejects booleans that are not true/false', () => {
      expect(issuesOf({ ...base, ...dbVars, DB_ENCRYPT: 'yes' })[0]).toMatch(/^DB_ENCRYPT/);
    });
  });

  describe('file API', () => {
    it('requires the URL and the key, and applies the defaults', () => {
      const issues = issuesOf({ CORS_ORIGINS: base.CORS_ORIGINS, ...dbVars });
      for (const name of ['FILE_API_URL', 'FILE_API_KEY']) {
        expect(issues.some((issue) => issue.startsWith(name))).toBe(true);
      }
      const env = loadEnv({ ...base, ...dbVars });
      expect(env.FILE_API_URL).toBe('http://files.test/api/archivo/v2');
      expect(env.FILE_API_TIMEOUT_MS).toBe(15000);
      expect(env.FILE_URL_TTL_SECONDS).toBe(60);
    });

    it('rejects a short key and a token valid for more than 300 seconds', () => {
      const issues = issuesOf({
        ...base,
        ...dbVars,
        FILE_API_KEY: 'short',
        FILE_URL_TTL_SECONDS: '600',
      });
      expect(issues.some((issue) => issue.startsWith('FILE_API_KEY'))).toBe(true);
      expect(issues.some((issue) => issue.startsWith('FILE_URL_TTL_SECONDS'))).toBe(true);
    });

    it('requires https in production', () => {
      const issues = issuesOf({ ...base, NODE_ENV: 'production', CONECTION_STRING: azureString });
      expect(issues).toContain('FILE_API_URL: must use https in production');
    });
  });
});
