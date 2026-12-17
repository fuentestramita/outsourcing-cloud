import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createHorariosController } from './horarios.controller.js';
import { createHorariosRepository } from './horarios.repository.js';
import { guardarHorarioSchemas } from './horarios.schemas.js';
import { createHorariosService } from './horarios.service.js';

/**
 * Horarios de Acceso (horariosUsuarios.asp): days and hours in which each enabled user may log
 * in (spLogin) and work (spValidaHorario on every request). Not tied to the active client.
 */
export function createHorariosRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const c = createHorariosController(createHorariosService(createHorariosRepository(db)));

  const router = Router();
  router.use(requireAuth);
  router.get('/', requirePermission('horarios.ver'), c.lista);
  router.put(
    '/:id',
    requirePermission('horarios.editar'),
    validate(guardarHorarioSchemas),
    c.guardar,
  );
  return router;
}
