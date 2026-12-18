import path from 'node:path';
import type { RequestHandler } from 'express';
import { getAuth, getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { ForbiddenError } from '../../shared/errors.js';
import { hasPermission } from '../permissions/permissions.js';
import { DIRECTORIO_FONDOS } from './impresos.datos.js';
import { DOCUMENTOS_IMPRESO, fondoSchemas, impresoSchemas } from './impresos.schemas.js';
import type { ImpresosService } from './impresos.service.js';

export function createImpresosController(service: ImpresosService) {
  const generar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, impresoSchemas);
    const { permisos } = DOCUMENTOS_IMPRESO[params.documento];
    const { perfil } = getAuth(req).user;
    if (!permisos.some((p) => hasPermission(perfil, p))) throw new ForbiddenError();
    const impreso = await service.generar(getCliente(req).id, params.documento, params.maestroId);
    res.set('Cache-Control', 'no-store').json(impreso);
  };

  /** Blank official form: a fixed list, served from the image's own folder. */
  const fondo: RequestHandler = (_req, res) => {
    const { params } = getValidated(res, fondoSchemas);
    res
      .set('Cache-Control', 'private, max-age=86400')
      .sendFile(path.join(DIRECTORIO_FONDOS, params.nombre));
  };

  return { generar, fondo };
}
