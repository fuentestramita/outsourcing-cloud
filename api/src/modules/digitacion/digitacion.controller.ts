import type { Request, RequestHandler } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { finSchemas, inicioSchemas } from './digitacion.schemas.js';
import type { DigitacionService, Origen } from './digitacion.service.js';

const origen = (req: Request): Origen => ({ user: getAuth(req).user, host: req.ip ?? '' });

export function createDigitacionController(service: DigitacionService) {
  const iniciar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, inicioSchemas);
    res.status(201).json({ registro: await service.iniciar(origen(req), body.pantalla) });
  };

  const terminar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, finSchemas);
    await service.terminar(origen(req), body.registro);
    res.status(204).end();
  };

  return { iniciar, terminar };
}
