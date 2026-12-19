import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { getAuth } from '../../middleware/auth.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../shared/errors.js';
import { hasPermission } from '../permissions/permissions.js';
import { LISTAS } from './listas.config.js';
import { createListasRepository } from './listas.repository.js';
import { agregarSchemas } from './listas.schemas.js';
import { createListasService } from './listas.service.js';

/** The "?" buttons next to the lists of the product forms (ajaxInsertValorCombo.asp). */
export function createListasRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const service = createListasService(createListasRepository(db));

  const agregar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, agregarSchemas);
    const { perfil } = getAuth(req).user;
    if (!LISTAS[params.lista].permisos.some((p) => hasPermission(perfil, p))) {
      throw new ForbiddenError();
    }
    const agregado = await service.agregar(params.lista, body);
    req.log.info({ recurso: 'listas', lista: params.lista, valor: agregado.valor }, 'item added');
    res.status(201).json(agregado);
  };

  const router = Router();
  router.use(requireAuth);
  router.post('/:lista', validate(agregarSchemas), agregar);
  return router;
}
