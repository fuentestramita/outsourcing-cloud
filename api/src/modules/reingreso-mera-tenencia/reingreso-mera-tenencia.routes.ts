import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReingresoMeraTenenciaController } from './reingreso-mera-tenencia.controller.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createReingresoMeraTenenciaRepository } from './reingreso-mera-tenencia.repository.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './reingreso-mera-tenencia.schemas.js';
import { createReingresoMeraTenenciaService } from './reingreso-mera-tenencia.service.js';

/**
 * Formulario Reingreso Mera Tenencia (frmReingresoMeraTenencia.asp). A Reingreso MT is found by its plate inside the active
 * client, as the ASP searches it; the plate is its identifier in the routes.
 */
export function createReingresoMeraTenenciaRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createReingresoMeraTenenciaController(
    createReingresoMeraTenenciaService(
      createReingresoMeraTenenciaRepository(db),
      createComunRepository(db),
      archivos,
    ),
  );
  const ver = requirePermission('reingresoMeraTenencia.ver');
  const editar = requirePermission('reingresoMeraTenencia.editar');
  const eliminar = requirePermission('reingresoMeraTenencia.eliminar');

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
