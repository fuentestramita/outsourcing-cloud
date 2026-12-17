import { pino, type Logger, type LoggerOptions } from 'pino';

/** Paths that must never reach the logs (passwords, tokens, cookies). */
export const redactPaths = [
  'password',
  'clave',
  '*.password',
  '*.clave',
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'body.password',
  'body.clave',
  'connectionString',
  '*.connectionString',
  'database.password',
];

export function createLogger(level: LoggerOptions['level'] = 'info'): Logger {
  return pino({
    level,
    base: { service: 'tramita-outsourcing-api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
    redact: { paths: redactPaths, censor: '[REDACTED]' },
  });
}

export type { Logger };
