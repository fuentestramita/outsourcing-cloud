import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createContribucionesController } from './contribuciones.controller.js';
import { createContribucionesRepository } from './contribuciones.repository.js';
import { guardarSchemas, listaSchemas } from './contribuciones.schemas.js';
import { createContribucionesService } from './contribuciones.service.js';

/**
 * Contribuciones (contribuciones.asp): property tax codes typed by hand for each rol, by year and
 * load type. Not tied to the active client (the table has no client).
 */
export function createContribucionesRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createContribucionesController(
    createContribucionesService(createContribucionesRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get('/', requirePermission('contribuciones.ver'), validate(listaSchemas), c.lista);
  router.put('/', requirePermission('contribuciones.editar'), validate(guardarSchemas), c.guardar);
  return router;
}
