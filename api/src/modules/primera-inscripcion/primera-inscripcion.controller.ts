import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  busquedaSchemas,
  citSchemas,
  crearSchemas,
  idSchemas,
  marcaSchemas,
  modificarSchemas,
  rutSchemas,
} from './primera-inscripcion.schemas.js';
import type { PrimeraInscripcionService } from './primera-inscripcion.service.js';

const RECURSO = 'primeraInscripcion';

export function createPrimeraInscripcionController(service: PrimeraInscripcionService) {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await service.catalogos());
  };

  const nueva: RequestHandler = async (req, res) => {
    res.json(await service.nueva(getCliente(req).id));
  };

  const buscar: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, busquedaSchemas);
    res.json(await service.buscar(getCliente(req).id, query));
  };

  const porId: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.porId(getCliente(req).id, params.id));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const ficha = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso: RECURSO, id: ficha.primeraInscripcion.id }, 'creado');
    res.status(201).json(ficha);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    const ficha = await service.modificar(getCliente(req).id, params.id, body);
    req.log.info({ recurso: RECURSO, id: params.id }, 'modificado');
    res.json(ficha);
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    await service.eliminar(getCliente(req).id, params.id);
    req.log.info({ recurso: RECURSO, id: params.id }, 'eliminado');
    res.status(204).end();
  };

  const modelos: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, marcaSchemas);
    res.json(await service.modelos(params.marcaId));
  };

  const cit: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, citSchemas);
    res.json(await service.cit(params.codigo));
  };

  const clientePorRut: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, rutSchemas);
    res.json(await service.clientePorRut(params.rut));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.archivos(contextoCliente(req, 'primeraInscripcion.ver'), params.id));
  };

  return {
    archivos,
    catalogos,
    nueva,
    buscar,
    porId,
    crear,
    modificar,
    eliminar,
    modelos,
    cit,
    clientePorRut,
  };
}
