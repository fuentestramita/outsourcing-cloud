import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import type { Permission } from '../permissions/permissions.js';
import { createDocumentosPeriodoController } from './documentos-periodo.controller.js';
import {
  createDocumentosPeriodoRepository,
  type ProcsDocumentoPeriodo,
} from './documentos-periodo.repository.js';
import { datosSchema, idSchemas, listaSchemas } from './documentos-periodo.schemas.js';
import {
  createDocumentosPeriodoService,
  type OpcionesDocumentoPeriodo,
} from './documentos-periodo.service.js';

/** Everything that differs between two "document per period" modules. */
export interface ConfigDocumentoPeriodo extends OpcionesDocumentoPeriodo {
  /** Entity name for the logs, e.g. "liquidacion". */
  recurso: string;
  procs: ProcsDocumentoPeriodo;
  permisos: { ver: Permission; editar: Permission; eliminar: Permission };
}

/**
 * List, read, create, update and delete period documents of the active client. Every route
 * requires a session, the permission and an active client (taken from the session).
 */
export function createDocumentosPeriodoRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  config: ConfigDocumentoPeriodo,
  archivos: ArchivosService,
): Router {
  const service = createDocumentosPeriodoService(
    createDocumentosPeriodoRepository(db, config.procs),
    config,
    archivos,
  );
  const controller = createDocumentosPeriodoController(
    service,
    config.recurso,
    datosSchema(config.procs.conFactura),
    config.permisos.ver,
  );

  const ver = requirePermission(config.permisos.ver);
  const editar = requirePermission(config.permisos.editar);
  const eliminar = requirePermission(config.permisos.eliminar);

  const router = Router();
  router.use(requireAuth);
  router.get('/', ver, requireCliente, validate(listaSchemas), controller.lista);
  router.get('/:id', ver, requireCliente, validate(idSchemas), controller.obtener);
  router.post('/', editar, requireCliente, validate(controller.crearSchemas), controller.crear);
  router.put(
    '/:id',
    editar,
    requireCliente,
    validate(controller.modificarSchemas),
    controller.modificar,
  );
  router.delete('/:id', eliminar, requireCliente, validate(idSchemas), controller.eliminar);
  return router;
}
