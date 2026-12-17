import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { createDocumentosController } from './documentos.controller.js';
import { createDocumentosRepository } from './documentos.repository.js';
import {
  asignarSchemas,
  buscarSchemas,
  crearSchemas,
  direccionSchemas,
  excelSchemas,
  idSchemas,
  listaSchemas,
  modificarSchemas,
} from './documentos.schemas.js';
import { createDocumentosService } from './documentos.service.js';

/**
 * Documentos (vwDocumentos.asp, vwDocumentosExcel.asp, frmDocumento.asp): documents that are not
 * vehicles. As the ASP, every route needs an active client (a new document is stored with it), but
 * the list is not filtered by client.
 */
export function createDocumentosRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createDocumentosController(
    createDocumentosService(createDocumentosRepository(db), archivos),
  );
  const ver = requirePermission('documentos.ver');
  const editar = requirePermission('documentos.editar');
  const eliminar = requirePermission('documentos.eliminar');

  const router = Router();
  router.use(requireAuth);
  router.get('/', ver, requireCliente, validate(listaSchemas), c.lista);
  router.get('/excel', ver, requireCliente, validate(excelSchemas), c.excel);
  router.get('/observaciones', ver, requireCliente, c.observaciones);
  router.get('/buscar', ver, requireCliente, validate(buscarSchemas), c.buscar);
  router.get('/direccion', editar, requireCliente, validate(direccionSchemas), c.direccion);
  router.post('/asignar-chileexpress', editar, requireCliente, validate(asignarSchemas), c.asignar);
  router.get('/:id', ver, requireCliente, validate(idSchemas), c.obtener);
  router.get('/:id/archivos', ver, requireCliente, validate(idSchemas), c.archivos);
  router.post('/', editar, requireCliente, validate(crearSchemas), c.crear);
  router.put('/:id', editar, requireCliente, validate(modificarSchemas), c.modificar);
  router.delete('/:id', eliminar, requireCliente, validate(idSchemas), c.eliminar);
  return router;
}
