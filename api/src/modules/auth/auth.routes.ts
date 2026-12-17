import { Router, type RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../shared/errors.js';
import { limpiarRut } from '../../shared/rut.js';
import type { createAuthController } from './auth.controller.js';
import { loginSchemas, seleccionarClienteSchemas } from './auth.schemas.js';

const FIFTEEN_MINUTES = 15 * 60_000;

const tooManyAttempts: RequestHandler = (_req, _res, next) => {
  next(
    new AppError(
      'Demasiados intentos. Espere unos minutos e intente de nuevo.',
      429,
      'TOO_MANY_REQUESTS',
    ),
  );
};

/*
 * Counters live in memory: enough for one instance. With several instances in Azure they must
 * move to a shared store (e.g. Redis) — pending in MIGRACION.md.
 */
function createLoginLimiters(): RequestHandler[] {
  return [
    // Per IP: slows down attacks spread over many users.
    rateLimit({ windowMs: FIFTEEN_MINUTES, limit: 30, handler: tooManyAttempts }),
    // Per IP and user: slows down password guessing on one account. Successful logins don't count.
    rateLimit({
      windowMs: FIFTEEN_MINUTES,
      limit: 5,
      skipSuccessfulRequests: true,
      handler: tooManyAttempts,
      keyGenerator: (req) => {
        const body = req.body as { usuario?: unknown } | undefined;
        // Same key however the RUT is written (with or without dots, k or K).
        const usuario = typeof body?.usuario === 'string' ? limpiarRut(body.usuario) : '';
        return `${ipKeyGenerator(req.ip ?? '')}|${usuario}`;
      },
    }),
  ];
}

export function createAuthRouter(
  controller: ReturnType<typeof createAuthController>,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  router.post('/login', ...createLoginLimiters(), validate(loginSchemas), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  router.put(
    '/cliente',
    requireAuth,
    requirePermission('clientes.seleccionar'),
    validate(seleccionarClienteSchemas),
    controller.seleccionarCliente,
  );
  return router;
}
