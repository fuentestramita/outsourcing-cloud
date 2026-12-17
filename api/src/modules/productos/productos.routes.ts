import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createProductosController } from './productos.controller.js';
import { createProductosRepository } from './productos.repository.js';
import {
  asignarSchemas,
  eliminarSchemas,
  etiquetasSchemas,
  excelSchemas,
  listaSchemas,
  prettSchemas,
} from './productos.schemas.js';
import { createProductosService } from './productos.service.js';

/**
 * Productos / Listado Maestro (lstProductos.asp) of the active client: list, exports to Excel,
 * PRETT and labels, "Eliminar marcados" and "Asignar automáticamente".
 */
export function createProductosRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createProductosController(
    createProductosService(createProductosRepository(db), archivos),
  );
  const ver = requirePermission('productos.ver');
  const editar = requirePermission('productos.editar');
  const eliminar = requirePermission('productos.eliminar');

  const router = Router();
  router.use(requireAuth);
  router.get('/estados', ver, c.estados);
  router.get('/', ver, requireCliente, validate(listaSchemas), c.lista);
  router.get('/excel', ver, requireCliente, validate(excelSchemas), c.excel);
  router.get('/excel-prett', ver, requireCliente, validate(prettSchemas), c.prett);
  router.get('/etiquetas', ver, requireCliente, validate(etiquetasSchemas), c.etiquetas);
  router.post('/eliminar', eliminar, requireCliente, validate(eliminarSchemas), c.eliminar);
  router.post('/asignar', editar, requireCliente, validate(asignarSchemas), c.asignar);
  return router;
}
