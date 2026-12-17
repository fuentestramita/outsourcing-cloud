import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createControlEntregasController } from './control-entregas.controller.js';
import { createControlEntregasRepository } from './control-entregas.repository.js';
import { listaSchemas } from './control-entregas.schemas.js';
import { createControlEntregasService } from './control-entregas.service.js';

/** Control de entregas (lstControlEntregas.asp): read-only list of the active client. */
export function createControlEntregasRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const controller = createControlEntregasController(
    createControlEntregasService(createControlEntregasRepository(db), archivos),
  );

  const router = Router();
  router.use(requireAuth);
  router.get(
    '/',
    requirePermission('controlEntregas.ver'),
    requireCliente,
    validate(listaSchemas),
    controller.lista,
  );
  return router;
}
