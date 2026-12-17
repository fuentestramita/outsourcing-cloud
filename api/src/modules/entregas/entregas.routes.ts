import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createEntregasController } from './entregas.controller.js';
import { createEntregasRepository } from './entregas.repository.js';
import { entregaSchemas, entregarSchemas, productoSchemas } from './entregas.schemas.js';
import { createEntregasService } from './entregas.service.js';

/**
 * ENTREGAS (vwListadoEntrega.asp, vwListadoEntregaTR.asp, vwListadoEntregaTRBco.asp and
 * vwListadoEntregaRI.asp): the rows of the active client pending delivery; delivering marks them
 * with a correlative, and the sheet of a delivery is read back to print it.
 */
export function createEntregasRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createEntregasController(createEntregasService(createEntregasRepository(db)));

  const router = Router();
  router.use(requireAuth, requirePermission('entregas.ver'), requireCliente);
  router.get('/:producto', validate(productoSchemas), c.pendientes);
  router.post(
    '/:producto',
    requirePermission('entregas.entregar'),
    validate(entregarSchemas),
    c.entregar,
  );
  router.get('/:producto/:ano/:correlativo', validate(entregaSchemas), c.entrega);
  return router;
}
