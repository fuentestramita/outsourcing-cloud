import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { guardarSchemas, listaSchemas } from './contribuciones.schemas.js';
import type { ContribucionesService } from './contribuciones.service.js';

export function createContribucionesController(service: ContribucionesService) {
  const lista: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(query));
  };

  const guardar: RequestHandler = async (_req, res) => {
    const { body } = getValidated(res, guardarSchemas);
    res.json(await service.guardar(body.filas));
  };

  return { lista, guardar };
}
