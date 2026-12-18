import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createImpresosController } from './impresos.controller.js';
import type { DatosImpresosStore } from './impresos.datos.js';
import { createImpresosRepository } from './impresos.repository.js';
import { fondoSchemas, impresoSchemas } from './impresos.schemas.js';
import { createImpresosService } from './impresos.service.js';

/**
 * Printed forms of Primera Inscripción (Solicitud) and Transferencia (Solicitud, TGR23, Solicitud de
 * Alzamiento). Read only: the permission is the one of the form that prints them.
 */
export function createImpresosRouter(
  db: ProcExecutor,
  datos: DatosImpresosStore,
  requireAuth: RequestHandler,
  ahora?: () => Date,
): Router {
  const controller = createImpresosController(
    createImpresosService(createImpresosRepository(db), datos, ahora),
  );

  const router = Router();
  router.use(requireAuth, requireCliente);
  router.get('/fondos/:nombre', validate(fondoSchemas), controller.fondo);
  router.get('/:documento/:maestroId', validate(impresoSchemas), controller.generar);
  return router;
}
