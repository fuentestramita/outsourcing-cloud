import sql from 'mssql';
import type { Env } from '../config/env.js';
import type { Logger } from '../shared/logger.js';

type DbEnv = Pick<Env, 'database' | 'DB_POOL_MAX' | 'DB_REQUEST_TIMEOUT_MS'>;

/** Connection (from CONECTION_STRING or DB_* variables) plus pool and timeouts of the API. */
export function buildPoolConfig({
  database,
  DB_POOL_MAX,
  DB_REQUEST_TIMEOUT_MS,
}: DbEnv): sql.config {
  return {
    ...database,
    connectionTimeout: database.connectionTimeout ?? 15000,
    requestTimeout: DB_REQUEST_TIMEOUT_MS,
    options: {
      appName: 'tramita-outsourcing-api',
      // As the ASP, whose login is in Spanish: several original procedures store dd/mm/aaaa text
      // in datetime columns without CONVERT(…, 103) (e.g. FechaEntregaValija in
      // spInsertTransferenciaBanco). With the driver default (mdy) a day above 12 fails and the
      // others swap day and month. Every date the API sends is dd/mm/aaaa text.
      dateFormat: 'dmy',
      // Unset values keep the driver defaults (tedious encrypts by default).
      ...definedOnly(database.options),
    },
    pool: { min: 0, max: DB_POOL_MAX, idleTimeoutMillis: 30000 },
  };
}

/** Creates the single connection pool of the process. It is not connected yet. */
export function createPool(env: DbEnv, logger: Logger): sql.ConnectionPool {
  const pool = new sql.ConnectionPool(buildPoolConfig(env));
  pool.on('error', (error: unknown) => {
    logger.error({ err: error }, 'database pool error');
  });
  return pool;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Connects the pool, retrying with backoff. The API keeps serving /health meanwhile and
 * /ready reports the database as unavailable until this succeeds.
 */
export async function connectWithRetry(
  pool: sql.ConnectionPool,
  logger: Logger,
  { maxDelayMs = 30000, signal }: { maxDelayMs?: number; signal?: AbortSignal } = {},
): Promise<void> {
  let delay = 1000;
  for (let attempt = 1; !signal?.aborted; attempt++) {
    try {
      await pool.connect();
      logger.info({ attempt }, 'database pool connected');
      return;
    } catch (error) {
      logger.warn({ err: error, attempt, retryInMs: delay }, 'database connection failed');
      await sleep(delay);
      delay = Math.min(delay * 2, maxDelayMs);
    }
  }
}

function definedOnly<T extends object>(value: T): { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]: Exclude<T[K], undefined>;
  };
}
