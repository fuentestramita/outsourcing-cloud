import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { reimpresionSchemas, reimprimirSchemas } from './despacho-correo.schemas.js';
import type { DespachoCorreoService } from './despacho-correo.service.js';

export function createDespachoCorreoController(service: DespachoCorreoService) {
  const pendientes: RequestHandler = async (_req, res) => {
    res.json(await service.pendientes());
  };

  const masivo: RequestHandler = async (_req, res) => {
    res.json(await service.masivo());
  };

  const reimpresion: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, reimpresionSchemas);
    res.json(await service.reimpresion(getCliente(req).id, query));
  };

  const reimprimir: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, reimprimirSchemas);
    res.json(await service.reimprimir(getCliente(req).id, params.id));
  };

  return { pendientes, masivo, reimpresion, reimprimir };
}
