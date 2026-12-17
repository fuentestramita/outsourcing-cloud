import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createReingresoMeraTenenciaRepository } from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import type { SolicitanteContrato } from './mera-tenencia.config.js';
import { createMeraTenenciaController } from './mera-tenencia.controller.js';
import { createMeraTenenciaRepository } from './mera-tenencia.repository.js';
import {
  contratoSchemas,
  crearContratoSchemas,
  crearSchemas,
  modificarSchemas,
  ppuSchemas,
  rutSchemas,
} from './mera-tenencia.schemas.js';
import { createMeraTenenciaService } from './mera-tenencia.service.js';

/**
 * Formulario Mera Tenencia (frmMeraTenencia.asp). A Mera Tenencia is found by its plate inside the
 * active client, as the ASP searches it (the first one if the plate has several); the plate is its
 * identifier in the routes. /contrato/:nroOperacion is the search by contract and its creation of
 * several Mera Tenencias.
 */
export function createMeraTenenciaRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  solicitante: SolicitanteContrato,
  archivos: ArchivosService,
): Router {
  const c = createMeraTenenciaController(
    createMeraTenenciaService(
      createMeraTenenciaRepository(db),
      createReingresoMeraTenenciaRepository(db),
      createComunRepository(db),
      solicitante,
      archivos,
    ),
  );
  const ver = requirePermission('meraTenencia.ver');
  const editar = requirePermission('meraTenencia.editar');
  const eliminar = requirePermission('meraTenencia.eliminar');
  const editarReingreso = requirePermission('reingresoMeraTenencia.editar');

  const router = Router();
  router.use(requireAuth);
  router.get('/catalogos', ver, c.catalogos);
  router.get('/nueva', ver, requireCliente, c.nueva);
  router.get('/nombre-rut/:rut', ver, validate(rutSchemas), c.nombrePorRut);
  router.get('/contrato/:nroOperacion', ver, requireCliente, validate(contratoSchemas), c.contrato);
  router.get(
    '/contrato/:nroOperacion/archivos',
    ver,
    requireCliente,
    validate(contratoSchemas),
    c.archivosContrato,
  );
  router.post(
    '/contrato/:nroOperacion',
    editar,
    requireCliente,
    validate(crearContratoSchemas),
    c.crearContrato,
  );
  router.get('/:ppu', ver, requireCliente, validate(ppuSchemas), c.buscar);
  router.get('/:ppu/archivos', ver, requireCliente, validate(ppuSchemas), c.archivos);
  router.post('/', editar, requireCliente, validate(crearSchemas), c.crear);
  router.put('/:ppu', editar, requireCliente, validate(modificarSchemas), c.modificar);
  router.delete('/:ppu', eliminar, requireCliente, validate(ppuSchemas), c.eliminar);
  router.post(
    '/:ppu/copiar-reingreso',
    ver,
    editarReingreso,
    requireCliente,
    validate(ppuSchemas),
    c.copiarAReingreso,
  );
  return router;
}
