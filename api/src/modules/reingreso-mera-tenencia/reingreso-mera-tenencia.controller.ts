import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './reingreso-mera-tenencia.schemas.js';
import type { ReingresoMeraTenenciaService } from './reingreso-mera-tenencia.service.js';

const RECURSO = 'reingresoMeraTenencia';

export function createReingresoMeraTenenciaController(service: ReingresoMeraTenenciaService) {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await service.catalogos());
  };

  const buscar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.buscar(getCliente(req).id, params.ppu));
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

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.archivos(contextoCliente(req, 'reingresoMeraTenencia.ver'), params.ppu));
  };

  return { archivos, catalogos, buscar, crear, modificar, eliminar };
}
