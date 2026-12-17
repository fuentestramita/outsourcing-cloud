import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { ProcExecutor } from '../../db/exec-proc.js';
import { getCliente, requireCliente, requirePermission } from '../../middleware/auth.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { ValidationError } from '../../shared/errors.js';
import type { Logger } from '../../shared/logger.js';
import { createCargaBancoRepository } from './carga-banco.repository.js';
import { cargaSchemas } from './carga-banco.schemas.js';
import { createCargaBancoService } from './carga-banco.service.js';

/** Bank files are a few hundred KB; 10 MB leaves room without letting a request grow unbounded. */
export const MAX_ARCHIVO = 10 * 1024 * 1024;

const EXTENSION = /\.(xls|xlsx)$/i;
const TIPOS = new Set([
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Some browsers send an unknown Excel file as a generic binary.
  'application/octet-stream',
]);

const subida = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ARCHIVO, files: 1, fields: 5 },
  fileFilter: (_req, file, aceptar) => {
    aceptar(null, EXTENSION.test(file.originalname) && TIPOS.has(file.mimetype));
  },
});

/** The file in memory (never on disk), with multer's errors as 400. */
const recibirArchivo: RequestHandler = (req, res, next) => {
  subida.single('archivo')(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const message =
        error.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera los 10 MB' : 'Archivo no válido';
      next(new ValidationError([{ path: 'archivo', message }]));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(
        new ValidationError([
          { path: 'archivo', message: 'Seleccione un archivo Excel (.xls o .xlsx)' },
        ]),
      );
      return;
    }
    next();
  });
};

/**
 * Carga de banco (carga.asp and the carga*.asp page of each product): loads a bank Excel file
 * into the active client, row by row, and lists the duplicates so they can be loaded again.
 */
export function createCargaBancoRouter(
  db: ProcExecutor,
  requireAuth: RequestHandler,
  logger: Logger,
): Router {
  const service = createCargaBancoService(createCargaBancoRepository(db), logger);

  const cargar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, cargaSchemas);
    const archivo = req.file?.buffer ?? Buffer.alloc(0);
    res.json(
      await service.cargar({
        clienteId: getCliente(req).id,
        producto: body.producto,
        archivo,
        ...(body.forzar ? { forzar: body.forzar } : {}),
      }),
    );
  };

  const router = Router();
  router.post(
    '/',
    requireAuth,
    requirePermission('cargaBanco.cargar'),
    requireCliente,
    recibirArchivo,
    validate(cargaSchemas),
    cargar,
  );
  return router;
}
