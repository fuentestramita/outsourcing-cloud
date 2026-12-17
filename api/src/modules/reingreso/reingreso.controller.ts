import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './reingreso.schemas.js';
import type { ReingresoService } from './reingreso.service.js';

const RECURSO = 'reingreso';

export function createReingresoController(service: ReingresoService) {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await service.catalogos());
  };

  const buscar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.buscar(getCliente(req).id, params.ppu));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.archivos(contextoCliente(req, 'reingreso.ver'), params.ppu));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const reingreso = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso: RECURSO, id: reingreso.id }, 'creado');
    res.status(201).json(reingreso);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    const reingreso = await service.modificar(getCliente(req).id, params.ppu, body);
    req.log.info({ recurso: RECURSO, id: reingreso.id }, 'modificado');
    res.json(reingreso);
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    const id = await service.eliminar(getCliente(req).id, params.ppu);
    req.log.info({ recurso: RECURSO, id }, 'eliminado');
    res.status(204).end();
  };

  return { catalogos, buscar, archivos, crear, modificar, eliminar };
}
