import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createConsultasLimboController } from './consultas-limbo.controller.js';
import { createConsultasLimboRepository } from './consultas-limbo.repository.js';
import { listaSchemas } from './consultas-limbo.schemas.js';
import { createConsultasLimboService } from './consultas-limbo.service.js';

/** Reporte de consultas Limbo (lstReporteConsultasLimbo.asp): read-only list of the active client. */
export function createConsultasLimboRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createConsultasLimboController(
    createConsultasLimboService(createConsultasLimboRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('consultasLimbo.ver'),
    requireCliente,
    validate(listaSchemas),
    controller.lista,
  );
  return router;
}
