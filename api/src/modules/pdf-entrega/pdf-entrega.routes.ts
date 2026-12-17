import { Router, type RequestHandler } from 'express';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createPdfEntregaController } from './pdf-entrega.controller.js';
import { buscarSchemas } from './pdf-entrega.schemas.js';
import { createPdfEntregaService } from './pdf-entrega.service.js';

/** PDF Entrega (lstPDFEntrega.asp): looks up one delivery PDF in the active client's folder. */
export function createPdfEntregaRouter(
  archivos: ArchivosService,
  requireAuth: RequestHandler,
): Router {
  const controller = createPdfEntregaController(createPdfEntregaService(archivos));

  const router = Router();
  router.use(requireAuth, requirePermission('pdfEntrega.ver'), requireCliente);
  router.get('/', validate(buscarSchemas), controller.buscar);
  return router;
}
