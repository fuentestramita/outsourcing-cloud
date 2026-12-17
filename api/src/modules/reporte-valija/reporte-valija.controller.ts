import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import type { ReporteValijaService } from './reporte-valija.service.js';

export function createReporteValijaController(service: ReporteValijaService) {
  const lista: RequestHandler = async (req, res) => {
    res.json(await service.lista(getCliente(req).id));
  };

  return { lista };
}
