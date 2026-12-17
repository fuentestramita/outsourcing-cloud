import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { listaSchemas } from './reporte-entregas.schemas.js';
import type { ReporteEntregasService } from './reporte-entregas.service.js';

export function createReporteEntregasController(service: ReporteEntregasService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(getCliente(req).id, query));
  };

  return { lista };
}
