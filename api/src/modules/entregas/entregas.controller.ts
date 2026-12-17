import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { entregaSchemas, entregarSchemas, productoSchemas } from './entregas.schemas.js';
import type { EntregasService } from './entregas.service.js';

export function createEntregasController(service: EntregasService) {
  const pendientes: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, productoSchemas);
    res.json(await service.pendientes(getCliente(req).id, params.producto));
  };

  const entregar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, entregarSchemas);
    res.status(201).json(await service.entregar(getCliente(req).id, params.producto, body));
  };

  const entrega: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, entregaSchemas);
    res.json(
      await service.entrega(getCliente(req).id, params.producto, params.correlativo, params.ano),
    );
  };

  return { pendientes, entregar, entrega };
}
