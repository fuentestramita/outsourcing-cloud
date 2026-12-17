import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { getAuth } from '../../middleware/auth.js';
import { getValidated, validate } from '../../middleware/validate.js';
import type { ArchivosService } from './archivos.service.js';

export const abrirSchemas = {
  body: z.object({ ref: z.string().min(1).max(4096) }).strict(),
};

/**
 * POST /api/archivos/abrir { ref }: checks the reference against the session and answers where and
 * with what token the browser downloads the file from api-file (see archivos.service.ts). A POST,
 * so the reference does not end up in URLs, history or logs.
 */
export function createArchivosRouter(
  archivos: ArchivosService,
  requireAuth: RequestHandler,
): Router {
  const abrir: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, abrirSchemas);
    const descarga = await archivos.descarga(body.ref, getAuth(req));
    req.log.info({ recurso: 'archivo' }, 'descarga autorizada');
    res.set('Cache-Control', 'no-store').json(descarga);
  };

  const router = Router();
  router.use(requireAuth);
  router.post('/abrir', validate(abrirSchemas), abrir);
  return router;
}
