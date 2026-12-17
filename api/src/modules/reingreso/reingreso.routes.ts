import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReingresoController } from './reingreso.controller.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createReingresoRepository } from './reingreso.repository.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './reingreso.schemas.js';
import { createReingresoService } from './reingreso.service.js';

/**
 * Formulario Reingreso (frmReingreso.asp). A Reingreso is found by its plate inside the active
 * client, as the ASP searches it; the plate is its identifier in the routes.
 */
export function createReingresoRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createReingresoController(
    createReingresoService(createReingresoRepository(db), createComunRepository(db), archivos),
  );
  const ver = requirePermission('reingreso.ver');
  const editar = requirePermission('reingreso.editar');
  const eliminar = requirePermission('reingreso.eliminar');

  const router = Router();
  router.use(requireAuth);
  router.get('/catalogos', ver, c.catalogos);
  router.get('/:ppu', ver, requireCliente, validate(ppuSchemas), c.buscar);
  router.get('/:ppu/archivos', ver, requireCliente, validate(ppuSchemas), c.archivos);
  router.post('/', editar, requireCliente, validate(crearSchemas), c.crear);
  router.put('/:ppu', editar, requireCliente, validate(modificarSchemas), c.modificar);
  router.delete('/:ppu', eliminar, requireCliente, validate(ppuSchemas), c.eliminar);
  return router;
}
