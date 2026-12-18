import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  contratoSchemas,
  crearContratoSchemas,
  crearSchemas,
  idSchemas,
  modificarSchemas,
  ppuSchemas,
  rutSchemas,
} from './mera-tenencia.schemas.js';
import type { MeraTenenciaService } from './mera-tenencia.service.js';

const RECURSO = 'meraTenencia';

export function createMeraTenenciaController(service: MeraTenenciaService) {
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

  const abrir: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.abrir(getCliente(req).id, params.id));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const meraTenencia = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso: RECURSO, id: meraTenencia.id }, 'creado');
    res.status(201).json(meraTenencia);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    const meraTenencia = await service.modificar(getCliente(req).id, params.id, body);
    req.log.info({ recurso: RECURSO, id: meraTenencia.id }, 'modificado');
    res.json(meraTenencia);
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    await service.eliminar(getCliente(req).id, params.id);
    req.log.info({ recurso: RECURSO, id: params.id }, 'eliminado');
    res.status(204).end();
  };

  const contrato: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, contratoSchemas);
    res.json(await service.contrato(getCliente(req).id, params.nroOperacion));
  };

  const crearContrato: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, crearContratoSchemas);
    const resultado = await service.crearContrato(getCliente(req).id, params.nroOperacion, body);
    req.log.info({ recurso: RECURSO, creadas: resultado.creadas }, 'creadas por contrato');
    res.status(201).json(resultado);
  };

  const copiarAReingreso: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    const resultado = await service.copiarAReingreso(getCliente(req).id, params.id);
    req.log.info({ recurso: 'reingresoMeraTenencia' }, 'copiado desde Mera Tenencia');
    res.status(201).json(resultado);
  };

  const nombrePorRut: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, rutSchemas);
    res.json(await service.nombrePorRut(params.rut));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.archivos(contextoCliente(req, 'meraTenencia.ver'), params.id));
  };

  const archivosContrato: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, contratoSchemas);
    res.json(
      await service.archivosContrato(contextoCliente(req, 'meraTenencia.ver'), params.nroOperacion),
    );
  };

  return {
    archivos,
    archivosContrato,
    catalogos,
    nueva,
    buscar,
    abrir,
    crear,
    modificar,
    eliminar,
    contrato,
    crearContrato,
    copiarAReingreso,
    nombrePorRut,
  };
}
