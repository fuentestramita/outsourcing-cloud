import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { crearSchemas, modificarSchemas, ppuSchemas } from './alzamiento.schemas.js';
import type { AlzamientoService } from './alzamiento.service.js';

const RECURSO = 'alzamiento';

export function createAlzamientoController(service: AlzamientoService) {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await service.catalogos());
  };

  const buscar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.buscar(getCliente(req).id, params.ppu));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const alzamiento = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso: RECURSO, id: alzamiento.id }, 'creado');
    res.status(201).json(alzamiento);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    const alzamiento = await service.modificar(getCliente(req).id, params.ppu, body);
    req.log.info({ recurso: RECURSO, id: alzamiento.id }, 'modificado');
    res.json(alzamiento);
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    const id = await service.eliminar(getCliente(req).id, params.ppu);
    req.log.info({ recurso: RECURSO, id }, 'eliminado');
    res.status(204).end();
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.archivos(contextoCliente(req, 'alzamiento.ver'), params.ppu));
  };

  return { archivos, catalogos, buscar, crear, modificar, eliminar };
}
