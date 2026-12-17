import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { Permission } from '../permissions/permissions.js';
import { createDocumentosProductoController } from './documentos-producto.controller.js';
import {
  createDocumentosProductoRepository,
  type ProcsDocumentoProducto,
} from './documentos-producto.repository.js';
import {
  crearSchemas,
  idSchemas,
  listaSchemas,
  modificarSchemas,
} from './documentos-producto.schemas.js';
import {
  createDocumentosProductoService,
  type OpcionesDocumentoProducto,
} from './documentos-producto.service.js';

/** Everything that differs between two "document per product" modules. */
export interface ConfigDocumentoProducto extends OpcionesDocumentoProducto {
  /** Entity name for the logs, e.g. "propuesta". */
  recurso: string;
  procs: ProcsDocumentoProducto;
  permisos: { ver: Permission; editar: Permission; eliminar: Permission };
}

/**
 * List, read, create, update and delete documents of the active client. Every route requires a
 * session, the permission and an active client (taken from the session).
 */
export function createDocumentosProductoRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  config: ConfigDocumentoProducto,
): Router {
  const service = createDocumentosProductoService(
    createDocumentosProductoRepository(db, config.procs),
    config,
  );
  const controller = createDocumentosProductoController(service, config.recurso);

  const ver = requirePermission(config.permisos.ver);
  const editar = requirePermission(config.permisos.editar);
  const eliminar = requirePermission(config.permisos.eliminar);

  const router = Router();
  router.use(requireAuth);
  router.get('/', ver, requireCliente, validate(listaSchemas), controller.lista);
  router.get('/:id', ver, requireCliente, validate(idSchemas), controller.obtener);
  router.post('/', editar, requireCliente, validate(crearSchemas), controller.crear);
  router.put('/:id', editar, requireCliente, validate(modificarSchemas), controller.modificar);
  router.delete('/:id', eliminar, requireCliente, validate(idSchemas), controller.eliminar);
  return router;
}
