import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createFlujoCajaController } from './flujo-caja.controller.js';
import { createFlujoCajaRepository } from './flujo-caja.repository.js';
import {
  costosSchemas,
  grabarCostosSchemas,
  reporteSchemas,
  ufSchemas,
} from './flujo-caja.schemas.js';
import { createFlujoCajaService } from './flujo-caja.service.js';

/**
 * Flujo de caja (lstFlujoCaja.asp, lstFlujoCajaExcel.asp): report of every client, not of the
 * active one. The results and their export are for profile 0 only (`flujoCaja.resultados`); the
 * monthly additional costs and the UF are seen by everyone with `ver` and saved with `editar`.
 */
export function createFlujoCajaRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createFlujoCajaController(createFlujoCajaService(createFlujoCajaRepository(db)));
  const ver = requirePermission('flujoCaja.ver');
  const resultados = requirePermission('flujoCaja.resultados');
  const editar = requirePermission('flujoCaja.editar');

  const router = Router();
  router.use(requireAuth);
  router.get('/clientes', resultados, c.clientes);
  router.get('/reporte', resultados, validate(reporteSchemas), c.reporte);
  router.get('/excel', resultados, validate(reporteSchemas), c.excel);
  router.get('/costos', ver, validate(costosSchemas), c.costos);
  router.put('/costos', editar, validate(grabarCostosSchemas), c.grabarCostos);
  router.put('/uf', editar, validate(ufSchemas), c.grabarUf);
  return router;
}
