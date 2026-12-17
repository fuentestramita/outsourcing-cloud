import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { listaSchemas } from './consultas-limbo.schemas.js';
import type { ConsultasLimboService } from './consultas-limbo.service.js';

export function createConsultasLimboController(service: ConsultasLimboService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(getCliente(req).id, query));
  };

  return { lista };
}
