import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { validate } from '../../middleware/validate.js';
import { createDigitacionController } from './digitacion.controller.js';
import { createDigitacionRepository } from './digitacion.repository.js';
import { finSchemas, inicioSchemas } from './digitacion.schemas.js';
import { createDigitacionService } from './digitacion.service.js';

/**
 * Time of use of each screen (spDigitacion; in the ASP, on page load and marcaHorario.asp on
 * unload). POST in both cases, so the web can send the end with fetch keepalive.
 */
export function createDigitacionRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  secret: string,
): Router {
  const controller = createDigitacionController(
    createDigitacionService(createDigitacionRepository(db), secret),
  );

  const router = Router();
  router.use(requireAuth);
  router.post('/', validate(inicioSchemas), controller.iniciar);
  router.post('/fin', validate(finSchemas), controller.terminar);
  return router;
}
