import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { reporteSchemas } from './reporte-gestion.schemas.js';
import type { ReporteGestionService } from './reporte-gestion.service.js';

export function createReporteGestionController(service: ReporteGestionService) {
  const reporte: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, reporteSchemas);
    res.json(await service.reporte(getCliente(req).id, query));
  };

  return { reporte };
}
