import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createDireccionesController } from './direcciones.controller.js';
import { createDireccionesRepository } from './direcciones.repository.js';
import { busquedaSchemas } from './direcciones.schemas.js';
import { createDireccionesService } from './direcciones.service.js';

/**
 * Búsqueda de direcciones (lstBuscaDireccion.asp): mailing addresses by RUT or operation number.
 * Searches every client, as the ASP (user decision), so it does not need an active client.
 */
export function createDireccionesRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createDireccionesController(
    createDireccionesService(createDireccionesRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('direcciones.ver'),
    validate(busquedaSchemas),
    controller.buscar,
  );
  return router;
}
