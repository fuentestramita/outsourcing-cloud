import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { createProductosRepository } from '../productos/productos.repository.js';
import { validate } from '../../middleware/validate.js';
import { createCertificadosController } from './certificados.controller.js';
import type { PlantillasStore } from './certificados.plantillas.js';
import { createCertificadosRepository } from './certificados.repository.js';
import { emitirSchemas, imagenSchemas, masivosSchemas } from './certificados.schemas.js';
import { createCertificadosService } from './certificados.service.js';

/**
 * Certificates of Primera Inscripción and Transferencia (CertificadoLeasing.asp,
 * CertificadoLeasingCopec.asp, CertificadoTAG.asp). The permission is the one of the form that prints
 * them (checked in the controller); the images only for the active client's templates.
 */
export function createCertificadosRouter(
  db: ProcExecutor,
  plantillas: PlantillasStore,
  requireAuth: RequestHandler,
  ahora?: () => Date,
): Router {
  const controller = createCertificadosController(
    createCertificadosService(createCertificadosRepository(db), plantillas, ahora),
    createProductosRepository(db),
  );

  const router = Router();
  router.use(requireAuth, requireCliente);
  router.get('/imagenes/:nombre', validate(imagenSchemas), controller.imagen);
  // Certificados Masivos: the button of Productos, with its filters.
  router.get(
    '/masivos',
    requirePermission('productos.ver'),
    validate(masivosSchemas),
    controller.masivos,
  );
  router.post('/:producto/:tipo', validate(emitirSchemas), controller.emitir);
  return router;
}
