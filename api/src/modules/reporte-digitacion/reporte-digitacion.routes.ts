import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReporteDigitacionController } from './reporte-digitacion.controller.js';
import { createReporteDigitacionRepository } from './reporte-digitacion.repository.js';
import { listaSchemas } from './reporte-digitacion.schemas.js';
import { createReporteDigitacionService } from './reporte-digitacion.service.js';

/**
 * Reporte de Digitación (lstReporteDigitacion.asp): time each user spent on each screen. It covers
 * every user, so it does not depend on the active client.
 */
export function createReporteDigitacionRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
): Router {
  const controller = createReporteDigitacionController(
    createReporteDigitacionService(createReporteDigitacionRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('reporteDigitacion.ver'),
    validate(listaSchemas),
    controller.lista,
  );
  return router;
}
