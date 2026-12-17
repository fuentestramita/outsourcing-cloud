import { Router, type RequestHandler } from 'express';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { requirePermission } from '../../middleware/auth.js';
import { enviarExcel } from '../../shared/excel.js';
import { createChileExpressRepository } from './chile-express.repository.js';
import { COLUMNAS_EXCEL, createChileExpressService } from './chile-express.service.js';

/**
 * Genera Excel ChileExpress (vwChileExpress.asp): file for Chilexpress with the documents marked
 * ChileExpress of every client, as the ASP (user decision, 2026-12-16). The ASP wrote it to the
 * public "temporal" folder of the site; here it is streamed to the user.
 */
export function createChileExpressRouter(db: ProcExecutor, requireAuth: RequestHandler): Router {
  const service = createChileExpressService(createChileExpressRepository(db));

  const resumen: RequestHandler = async (_req, res) => {
    res.json(await service.resumen());
  };

  const excel: RequestHandler = async (_req, res) => {
    await enviarExcel(
      res,
      'CHILEEXPRESS.xlsx',
      'ChileExpress',
      COLUMNAS_EXCEL,
      await service.excel(),
    );
  };

  const router = Router();
  router.use(requireAuth, requirePermission('chileExpress.generar'));
  router.get('/', resumen);
  router.get('/excel', excel);
  return router;
}
