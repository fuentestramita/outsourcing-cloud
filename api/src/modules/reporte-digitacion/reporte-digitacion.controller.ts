import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { listaSchemas } from './reporte-digitacion.schemas.js';
import type { ReporteDigitacionService } from './reporte-digitacion.service.js';

export function createReporteDigitacionController(service: ReporteDigitacionService) {
  const lista: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(query));
  };

  return { lista };
}
