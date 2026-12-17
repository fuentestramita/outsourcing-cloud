import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { guardarHorarioSchemas } from './horarios.schemas.js';
import type { HorariosService } from './horarios.service.js';

export function createHorariosController(service: HorariosService) {
  const lista: RequestHandler = async (_req, res) => {
    res.json(await service.lista());
  };

  const guardar: RequestHandler = async (_req, res) => {
    const { params, body } = getValidated(res, guardarHorarioSchemas);
    await service.guardar(params.id, body);
    res.status(204).end();
  };

  return { lista, guardar };
}
