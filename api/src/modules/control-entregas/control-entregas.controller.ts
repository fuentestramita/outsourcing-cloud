import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { listaSchemas } from './control-entregas.schemas.js';
import type { ControlEntregasService } from './control-entregas.service.js';

export function createControlEntregasController(service: ControlEntregasService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(contextoCliente(req, 'controlEntregas.ver'), query));
  };

  return { lista };
}
