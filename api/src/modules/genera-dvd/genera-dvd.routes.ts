import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createGeneraDvdController } from './genera-dvd.controller.js';
import { createGeneraDvdRepository } from './genera-dvd.repository.js';
import { excelSchemas, zipSchemas } from './genera-dvd.schemas.js';
import { createGeneraDvdService } from './genera-dvd.service.js';

/** Genera DVD (lstGeneraDVD.asp): Excel of the listing and ZIP of its PDFs, for the active client. */
export function createGeneraDvdRouter(
  db: ProcExecutor,
  archivos: ArchivosService,
  requireAuth: RequestHandler,
): Router {
  const controller = createGeneraDvdController(
    createGeneraDvdService(createGeneraDvdRepository(db), archivos),
  );

  const router = Router();
  router.use(requireAuth, requirePermission('generaDvd.generar'), requireCliente);
  router.get('/excel', validate(excelSchemas), controller.excel);
  router.post('/zip', validate(zipSchemas), controller.zip);
  return router;
}
