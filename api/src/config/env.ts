import sql from 'mssql';
import { z } from 'zod';

const booleanFromString = z.enum(['true', 'false']).transform((value) => value === 'true');

/**
 * Where the database connection string can come from, in order. Azure App Service exposes a
 * value set under "Connection strings" with a prefix that depends on its type; set as an
 * application setting it keeps its plain name.
 */
export const CONNECTION_STRING_VARS = [
  'CONECTION_STRING',
  'SQLAZURECONNSTR_CONECTION_STRING',
  'SQLCONNSTR_CONECTION_STRING',
  'CUSTOMCONNSTR_CONECTION_STRING',
] as const;

/** Connection part of the mssql configuration (pool and timeouts are added by db/pool.ts). */
export interface DbConnection {
  server: string;
  port: number | undefined;
  database: string | undefined;
  user: string | undefined;
  password: string | undefined;
  connectionTimeout?: number | undefined;
  authentication?: sql.config['authentication'];
  options: {
    encrypt: boolean | 'strict' | undefined;
    trustServerCertificate: boolean | undefined;
    instanceName?: string | undefined;
  };
}

const optionalText = z.string().min(1).optional();
/** Optional value where an empty variable (as left in .env) means no value. */
const textOrEmpty = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();

const nodeEnv = z.enum(['development', 'test', 'production']).default('development');

/** Everything except the database connection. */
const appSchema = z
  .object({
    NODE_ENV: nodeEnv,
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    CORS_ORIGINS: z
      .string()
      .min(1)
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.url()).min(1)),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10000),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DB_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),

    // Session: signed token in an httpOnly cookie.
    SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
    // Closes the session after this many minutes without activity (sliding).
    SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(480).default(30),
    // Closes the session after this many hours even with activity.
    SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(24).default(12),
    // Common parent domain when web and API are subdomains (e.g. ".midominio.cl"). Empty in local.
    COOKIE_DOMAIN: z.string().min(1).optional(),
    // Only for local http without a certificate. Always true in production.
    COOKIE_SECURE: booleanFromString.default(true),

    // File API (PDFs, api-file on the file server): base URL of its v2 endpoints.
    FILE_API_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
    // Key the API sends to api-file (X-Api-Key). Same value as FILES_SERVICE_KEY there.
    FILE_API_KEY: z.string().min(32, 'must be at least 32 characters'),
    // Validity of a download token, counted by api-file's clock; it accepts 10 to 300.
    FILE_URL_TTL_SECONDS: z.coerce.number().int().min(10).max(300).default(60),
    FILE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(15000),

    // Formulario Mera Tenencia, búsqueda por contrato: solicitante que frmMeraTenencia.asp fijaba en el
    // código. Son datos de una persona: van aquí y no en el repositorio. Vacío = sin valor.
    MERA_TENENCIA_RUT_SOLICITANTE: textOrEmpty,
    MERA_TENENCIA_TELEFONO_SOLICITANTE: textOrEmpty,
    // Certificados (Leasing, Copec, TAG): carpeta privada con plantillas.json e imagenes/ (firmas y datos
    // de funcionarios de los bancos, fuera del repositorio). Vacío = los certificados responden 503.
    CERTIFICADOS_DIR: textOrEmpty,
    // Formularios impresos (Solicitudes, TGR23, Alzamiento): carpeta privada con impresos.json (datos del
    // solicitante y notarios que el ASP tenía fijos). Vacío = los impresos responden 503.
    IMPRESOS_DIR: textOrEmpty,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'must be true in production',
      });
    }
    if (!env.FILE_API_URL.startsWith('https://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['FILE_API_URL'],
        message: 'must use https in production',
      });
    }
  });

/**
 * Database connection, validated separately so every problem is reported at once even when
 * another variable is also wrong.
 */
const rawDbSchema = z.object({
  NODE_ENV: nodeEnv,
  // Option 1: a single connection string (takes precedence).
  connectionString: optionalText,
  // Option 2: separate variables.
  DB_SERVER: optionalText,
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(1433),
  DB_NAME: optionalText,
  DB_USER: optionalText,
  DB_PASSWORD: optionalText,
  DB_ENCRYPT: booleanFromString.default(true),
  DB_TRUST_SERVER_CERT: booleanFromString.default(false),
});

type RawEnv = z.output<typeof rawDbSchema>;

const dbSchema = rawDbSchema.transform((raw, ctx) => resolveDatabase(raw, ctx));

function resolveDatabase(raw: RawEnv, ctx: z.RefinementCtx): DbConnection {
  const database = raw.connectionString
    ? fromConnectionString(raw.connectionString, ctx)
    : fromVariables(raw, ctx);

  if (raw.NODE_ENV === 'production') {
    // tedious encrypts unless told otherwise; in the cloud it must never be disabled.
    if (database.options.encrypt === false) {
      ctx.addIssue({
        code: 'custom',
        path: ['database'],
        message: 'encryption must be enabled in production',
      });
    }
    if (database.options.trustServerCertificate === true) {
      ctx.addIssue({
        code: 'custom',
        path: ['database'],
        message: 'the server certificate must not be trusted blindly in production',
      });
    }
  }
  return database;
}

function fromConnectionString(connectionString: string, ctx: z.RefinementCtx): DbConnection {
  const parsed = sql.ConnectionPool.parseConnectionString(connectionString);
  const database: DbConnection = {
    server: parsed.server,
    port: parsed.port,
    database: parsed.database,
    user: parsed.user,
    password: parsed.password,
    connectionTimeout: parsed.connectionTimeout,
    authentication: parsed.authentication,
    options: {
      encrypt: normalizeEncrypt(parsed.options.encrypt),
      trustServerCertificate: parsed.options.trustServerCertificate,
      instanceName: parsed.options.instanceName,
    },
  };

  // Never echo the connection string: it contains the password.
  const missing: string[] = [];
  if (!parsed.server) missing.push('Server/Data Source');
  if (!parsed.database) missing.push('Database/Initial Catalog');
  if (!parsed.authentication && (!parsed.user || !parsed.password)) {
    missing.push('User ID and Password');
  }
  if (missing.length > 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['CONECTION_STRING'],
      message: `missing ${missing.join(', ')}`,
    });
  }
  return database;
}

function normalizeEncrypt(value: unknown): DbConnection['options']['encrypt'] {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  if (value === 'strict') return 'strict';
  return undefined;
}

function fromVariables(raw: RawEnv, ctx: z.RefinementCtx): DbConnection {
  for (const name of ['DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const) {
    if (!raw[name]) {
      ctx.addIssue({
        code: 'custom',
        path: [name],
        message: `required when ${CONNECTION_STRING_VARS[0]} is not set`,
      });
    }
  }
  return {
    server: raw.DB_SERVER ?? '',
    port: raw.DB_PORT,
    database: raw.DB_NAME,
    user: raw.DB_USER,
    password: raw.DB_PASSWORD,
    options: { encrypt: raw.DB_ENCRYPT, trustServerCertificate: raw.DB_TRUST_SERVER_CERT },
  };
}

export type Env = z.output<typeof appSchema> & { database: DbConnection };

export class EnvValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(
      `Invalid environment configuration:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`,
    );
    this.name = 'EnvValidationError';
  }
}

/** Parses and validates the environment. Throws listing every missing or invalid variable. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const connectionString = CONNECTION_STRING_VARS.map((name) => source[name]).find(Boolean);
  const app = appSchema.safeParse(source);
  const database = dbSchema.safeParse({ ...source, connectionString });
  if (!app.success || !database.success) {
    const issues = [...(app.error?.issues ?? []), ...(database.error?.issues ?? [])];
    throw new EnvValidationError(
      issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  return { ...app.data, database: database.data };
}
