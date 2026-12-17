import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReporteGestionController } from './reporte-gestion.controller.js';
import { createReporteGestionRepository } from './reporte-gestion.repository.js';
import { reporteSchemas } from './reporte-gestion.schemas.js';
import { createReporteGestionService } from './reporte-gestion.service.js';

/** Reporte de Gestión (lstReporteGestion.asp): monthly counts per product of the active client. */
export function createReporteGestionRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createReporteGestionController(
    createReporteGestionService(createReporteGestionRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('reporteGestion.ver'),
    requireCliente,
    validate(reporteSchemas),
    controller.reporte,
  );
  return router;
}
