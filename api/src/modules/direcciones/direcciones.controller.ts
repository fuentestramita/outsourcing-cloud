import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { busquedaSchemas } from './direcciones.schemas.js';
import type { DireccionesService } from './direcciones.service.js';

export function createDireccionesController(service: DireccionesService) {
  const buscar: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, busquedaSchemas);
    res.json(await service.buscar(query));
  };

  return { buscar };
}
