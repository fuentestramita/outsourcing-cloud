import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { createReporteValijaController } from './reporte-valija.controller.js';
import { createReporteValijaRepository } from './reporte-valija.repository.js';
import { createReporteValijaService } from './reporte-valija.service.js';

/** Reporte Valija (lstReporteValija.asp): Primera Inscripción of the active client in the last 24 hours. */
export function createReporteValijaRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createReporteValijaController(
    createReporteValijaService(createReporteValijaRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get('/', requirePermission('reporteValija.ver'), requireCliente, controller.lista);
  return router;
}
