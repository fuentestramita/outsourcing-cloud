import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createAlzamientoController } from './alzamiento.controller.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createAlzamientoRepository } from './alzamiento.repository.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './alzamiento.schemas.js';
import { createAlzamientoService } from './alzamiento.service.js';

/**
 * Formulario Alzamiento (frmAlzamiento.asp). An Alzamiento is found by its plate inside the active
 * client, as the ASP searches it; the plate is its identifier in the routes.
 */
export function createAlzamientoRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createAlzamientoController(
    createAlzamientoService(createAlzamientoRepository(db), createComunRepository(db), archivos),
  );
  const ver = requirePermission('alzamiento.ver');
  const editar = requirePermission('alzamiento.editar');
  const eliminar = requirePermission('alzamiento.eliminar');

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
