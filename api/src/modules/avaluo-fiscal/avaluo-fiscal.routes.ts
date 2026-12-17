import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createAvaluoFiscalController } from './avaluo-fiscal.controller.js';
import { createAvaluoFiscalRepository } from './avaluo-fiscal.repository.js';
import { listaSchemas } from './avaluo-fiscal.schemas.js';
import { createAvaluoFiscalService } from './avaluo-fiscal.service.js';

/**
 * Avalúo fiscal (lstAvaluoFiscal.asp): list of the active client and its Excel file. The ASP
 * wrote the file to a public folder of the site; here it is streamed to the user.
 */
export function createAvaluoFiscalRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createAvaluoFiscalController(
    createAvaluoFiscalService(createAvaluoFiscalRepository(db)),
  );

  const router = Router();
  router.use(requireAuth, requirePermission('avaluoFiscal.ver'), requireCliente);
  router.get('/', validate(listaSchemas), controller.lista);
  router.get('/excel', controller.excel);
  return router;
}
