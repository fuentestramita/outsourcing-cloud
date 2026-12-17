import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createHistoricoCargaController } from './historico-carga.controller.js';
import { createHistoricoCargaRepository } from './historico-carga.repository.js';
import { listaSchemas } from './historico-carga.schemas.js';
import { createHistoricoCargaService } from './historico-carga.service.js';

/** Histórico de carga (lstHistoricoCarga.asp): read-only list of the active client, paged in SQL. */
export function createHistoricoCargaRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createHistoricoCargaController(
    createHistoricoCargaService(createHistoricoCargaRepository(db)),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('historicoCarga.ver'),
    requireCliente,
    validate(listaSchemas),
    controller.lista,
  );
  return router;
}
