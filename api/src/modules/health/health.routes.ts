import { Router } from 'express';

export interface HealthDeps {
  /** True when the database pool is connected and healthy. */
  isDatabaseReady: () => boolean;
}

/**
 * GET /health: the process is alive (for the platform's liveness probe).
 * GET /ready: the API can serve traffic, i.e. the database is reachable (for the load balancer).
 */
export function createHealthRouter({ isDatabaseReady }: HealthDeps): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/ready', (_req, res) => {
    const database = isDatabaseReady();
    res.status(database ? 200 : 503).json({
      status: database ? 'ready' : 'unavailable',
      checks: { database: database ? 'up' : 'down' },
    });
  });

  return router;
}
