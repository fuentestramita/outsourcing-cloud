import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReporteEntregasController } from './reporte-entregas.controller.js';
import { createReporteEntregasRepository } from './reporte-entregas.repository.js';
import { hojaSchemas, listaSchemas } from './reporte-entregas.schemas.js';
import { createReporteEntregasService } from './reporte-entregas.service.js';

/**
 * Reporte de Entregas (lstReporteEntrega.asp): read-only list of the active client, paged in SQL,
 * and the sheet of a delivery to print it or download it as Word.
 */
export function createReporteEntregasRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const controller = createReporteEntregasController(
    createReporteEntregasService(createReporteEntregasRepository(db)),
  );

  const router = Router();
  router.use(requireAuth, requirePermission('reporteEntregas.ver'), requireCliente);
  router.get('/', validate(listaSchemas), controller.lista);
  router.get('/:producto/:ano/:nroEntrega', validate(hojaSchemas), controller.hoja);
  router.get('/:producto/:ano/:nroEntrega/word', validate(hojaSchemas), controller.word);
  return router;
}
