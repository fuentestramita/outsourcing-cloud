import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createAlzamientoRepository } from '../alzamiento/alzamiento.repository.js';
import { createComunRepository } from '../formulario-producto/comun.repository.js';
import { createPrimeraInscripcionRepository } from '../primera-inscripcion/primera-inscripcion.repository.js';
import { createReingresoMeraTenenciaRepository } from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import type { TipoTransferencia } from './transferencia.config.js';
import { createTransferenciaController } from './transferencia.controller.js';
import { createTransferenciaRepository } from './transferencia.repository.js';
import {
  crearSchemas,
  marcaSchemas,
  modificarSchemas,
  ppuSchemas,
  rutSchemas,
} from './transferencia.schemas.js';
import { createTransferenciaService } from './transferencia.service.js';

/**
 * Formulario Transferencia (frmTransferencia.asp) and, with TRANSFERENCIA_BANCO,
 * frmTransferenciaBanco.asp. As the ASP, a Transferencia is found by its plate inside the active
 * client (the procedure allows one per plate and client).
 */
export function createTransferenciaRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  archivos: ArchivosService,
  tipo: TipoTransferencia,
): Router {
  const c = createTransferenciaController(
    createTransferenciaService(
      createTransferenciaRepository(db),
      createPrimeraInscripcionRepository(db),
      createReingresoMeraTenenciaRepository(db),
      createAlzamientoRepository(db),
      createComunRepository(db),
      archivos,
      tipo,
    ),
    tipo,
  );
  const ver = requirePermission('transferencia.ver');
  const editar = requirePermission('transferencia.editar');
  const eliminar = requirePermission('transferencia.eliminar');

  const router = Router();
  router.use(requireAuth);
  router.get('/catalogos', ver, c.catalogos);
  router.get('/formulario-nuevo', ver, requireCliente, c.nueva);
  router.get('/modelos/:marcaId', ver, validate(marcaSchemas), c.modelos);
  router.get('/direccion/:rut', ver, validate(rutSchemas), c.direccion);
  router.get('/:ppu', ver, requireCliente, validate(ppuSchemas), c.buscar);
  router.get('/:ppu/archivos', ver, requireCliente, validate(ppuSchemas), c.archivos);
  router.post('/', editar, requireCliente, validate(crearSchemas), c.crear);
  router.put('/:ppu', editar, requireCliente, validate(modificarSchemas), c.modificar);
  router.delete('/:ppu', eliminar, requireCliente, validate(ppuSchemas), c.eliminar);
  return router;
}
