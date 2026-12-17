import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createControlPagosController } from './control-pagos.controller.js';
import { createControlPagosRepository } from './control-pagos.repository.js';
import {
  cobrosSchemas,
  excelSchemas,
  listaSchemas,
  reembolsoSchemas,
} from './control-pagos.schemas.js';
import { createControlPagosService } from './control-pagos.service.js';

/**
 * Control de pagos (lstControlPagos.asp, lstControlPagosExcel.asp) of the active client: list,
 * two exports and the bulk assignment of reimbursements and service charges.
 */
export function createControlPagosRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createControlPagosController(
    createControlPagosService(createControlPagosRepository(db), archivos),
  );
  const ver = requirePermission('controlPagos.ver');
  const editar = requirePermission('controlPagos.editar');

  const router = Router();
  router.use(requireAuth);
  router.get('/', ver, requireCliente, validate(listaSchemas), c.lista);
  router.get('/excel/:modo', ver, requireCliente, validate(excelSchemas), c.excel);
  router.post('/reembolso', editar, requireCliente, validate(reembolsoSchemas), c.reembolso);
  router.post('/cobro', editar, requireCliente, validate(cobrosSchemas), c.cobro);
  return router;
}
