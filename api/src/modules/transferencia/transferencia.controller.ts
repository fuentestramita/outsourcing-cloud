import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  crearSchemas,
  marcaSchemas,
  modificarSchemas,
  ppuSchemas,
  rutSchemas,
} from './transferencia.schemas.js';
import type { TipoTransferencia } from './transferencia.config.js';
import type { TransferenciaService } from './transferencia.service.js';

export function createTransferenciaController(
  service: TransferenciaService,
  { recurso }: TipoTransferencia,
) {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await service.catalogos());
  };

  const nueva: RequestHandler = async (req, res) => {
    res.json(await service.nueva(getCliente(req).id));
  };

  const buscar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.buscar(getCliente(req).id, params.ppu));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const transferencia = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso, id: transferencia.id }, 'creado');
    res.status(201).json(transferencia);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    const transferencia = await service.modificar(getCliente(req).id, params.ppu, body);
    req.log.info({ recurso, id: transferencia.id }, 'modificado');
    res.json(transferencia);
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    const id = await service.eliminar(getCliente(req).id, params.ppu);
    req.log.info({ recurso, id }, 'eliminado');
    res.status(204).end();
  };

  const modelos: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, marcaSchemas);
    res.json(await service.modelos(params.marcaId));
  };

  const direccion: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, rutSchemas);
    res.json(await service.direccion(params.rut));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, ppuSchemas);
    res.json(await service.archivos(contextoCliente(req, 'transferencia.ver'), params.ppu));
  };

  return { archivos, catalogos, nueva, buscar, crear, modificar, eliminar, modelos, direccion };
}
