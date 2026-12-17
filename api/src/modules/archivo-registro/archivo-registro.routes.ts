import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requireCliente, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createArchivoRegistroController } from './archivo-registro.controller.js';
import { createArchivoRegistroRepository } from './archivo-registro.repository.js';
import {
  envioSchemas,
  generarSchemas,
  listaSchemas,
  vistaPreviaSchemas,
} from './archivo-registro.schemas.js';
import { createArchivoRegistroService } from './archivo-registro.service.js';

/**
 * Genera Archivo TXT (lstArchivoEnviar.asp and ArchivoRegistro.asp): fixed-width file of the
 * active client's Mera Tenencia to send to the Registro. Generating marks them as sent.
 */
export function createArchivoRegistroRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createArchivoRegistroController(
    createArchivoRegistroService(createArchivoRegistroRepository(db)),
  );

  const router = Router();
  router.use(requireAuth, requirePermission('archivoRegistro.generar'), requireCliente);
  router.get('/', validate(listaSchemas), c.pendientes);
  router.post('/vista-previa', validate(vistaPreviaSchemas), c.vistaPrevia);
  router.post('/generar', validate(generarSchemas), c.generar);
  router.get('/envios/:correlativo', validate(envioSchemas), c.envio);
  return router;
}
