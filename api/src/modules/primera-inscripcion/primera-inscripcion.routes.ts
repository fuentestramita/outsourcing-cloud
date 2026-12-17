import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createReingresoMeraTenenciaRepository } from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import { createPrimeraInscripcionController } from './primera-inscripcion.controller.js';
import { createPrimeraInscripcionRepository } from './primera-inscripcion.repository.js';
import {
  busquedaSchemas,
  citSchemas,
  crearSchemas,
  idSchemas,
  marcaSchemas,
  modificarSchemas,
  rutSchemas,
} from './primera-inscripcion.schemas.js';
import { createPrimeraInscripcionService } from './primera-inscripcion.service.js';

/**
 * Formulario Primera Inscripción (frmPrimeraInscripcion.asp). The search uses the Filtro of the ASP
 * (PPU, N° Factura, RUT Factura) inside the active client; a form is then opened by its MaestroID.
 */
export function createPrimeraInscripcionRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
): Router {
  const c = createPrimeraInscripcionController(
    createPrimeraInscripcionService(
      createPrimeraInscripcionRepository(db),
      createReingresoMeraTenenciaRepository(db),
      createComunRepository(db),
      archivos,
    ),
  );
  const ver = requirePermission('primeraInscripcion.ver');
  const editar = requirePermission('primeraInscripcion.editar');
  const eliminar = requirePermission('primeraInscripcion.eliminar');

  const router = Router();
  router.use(requireAuth);
  router.get('/catalogos', ver, c.catalogos);
  router.get('/nueva', ver, requireCliente, c.nueva);
  router.get('/buscar', ver, requireCliente, validate(busquedaSchemas), c.buscar);
  router.get('/modelos/:marcaId', ver, validate(marcaSchemas), c.modelos);
  router.get('/cit/:codigo', ver, validate(citSchemas), c.cit);
  router.get('/cliente-rut/:rut', ver, validate(rutSchemas), c.clientePorRut);
  router.get('/:id', ver, requireCliente, validate(idSchemas), c.porId);
  router.get('/:id/archivos', ver, requireCliente, validate(idSchemas), c.archivos);
  router.post('/', editar, requireCliente, validate(crearSchemas), c.crear);
  router.put('/:id', editar, requireCliente, validate(modificarSchemas), c.modificar);
  router.delete('/:id', eliminar, requireCliente, validate(idSchemas), c.eliminar);
  return router;
}
