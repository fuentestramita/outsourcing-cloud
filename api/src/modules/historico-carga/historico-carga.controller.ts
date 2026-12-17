import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { listaSchemas } from './historico-carga.schemas.js';
import type { HistoricoCargaService } from './historico-carga.service.js';

export function createHistoricoCargaController(service: HistoricoCargaService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(getCliente(req).id, query));
  };

  return { lista };
}
