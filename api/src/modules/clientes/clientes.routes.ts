import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import type { createClientesController } from './clientes.controller.js';

export function createClientesRouter(
  controller: ReturnType<typeof createClientesController>,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  router.get('/', requireAuth, requirePermission('clientes.seleccionar'), controller.listaActivos);
  return router;
}
