import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createDespachoCorreoController } from './despacho-correo.controller.js';
import { createDespachoCorreoRepository } from './despacho-correo.repository.js';
import { reimpresionSchemas, reimprimirSchemas } from './despacho-correo.schemas.js';
import { createDespachoCorreoService } from './despacho-correo.service.js';

/**
 * Despacho Correo: mass print of the pending dispatch sheets of every client
 * (printDespachoCorreo.asp) and re-print of one of the active client (pagPrintDespachoCorreo.asp).
 * Printing marks the sheets as dispatched, so it is a POST.
 */
export function createDespachoCorreoRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createDespachoCorreoController(
    createDespachoCorreoService(createDespachoCorreoRepository(db)),
  );
  const imprimir = requirePermission('despachoCorreo.imprimir');
  const reimprimir = requirePermission('despachoCorreo.reimprimir');

  const router = Router();
  router.use(requireAuth);
  router.get('/pendientes', imprimir, c.pendientes);
  router.post('/masivo', imprimir, c.masivo);
  router.get(
    '/reimpresion',
    reimprimir,
    requireCliente,
    validate(reimpresionSchemas),
    c.reimpresion,
  );
  router.post(
    '/reimpresion/:id',
    reimprimir,
    requireCliente,
    validate(reimprimirSchemas),
    c.reimprimir,
  );
  return router;
}
