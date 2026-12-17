import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type { Permission } from '../permissions/permissions.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  idSchemas,
  listaSchemas,
  type DatosDocumentoPeriodo,
} from './documentos-periodo.schemas.js';
import type { DocumentosPeriodoService } from './documentos-periodo.service.js';

/** HTTP ↔ service. `recurso` names the entity in the logs (e.g. "liquidacion"). */
export function createDocumentosPeriodoController(
  service: DocumentosPeriodoService,
  recurso: string,
  datos: z.ZodType<DatosDocumentoPeriodo>,
  permisoVer: Permission,
) {
  const crearSchemas = { body: datos };
  const modificarSchemas = { ...idSchemas, body: datos };

  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(contextoCliente(req, permisoVer), query));
  };

  const obtener: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.obtener(getCliente(req).id, params.id));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const documento = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso, id: documento.id }, 'creado');
    res.status(201).json(documento);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    res.json(await service.modificar(getCliente(req).id, params.id, body));
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    await service.eliminar(getCliente(req).id, params.id);
    req.log.info({ recurso, id: params.id }, 'eliminado');
    res.status(204).end();
  };

  return { lista, obtener, crear, modificar, eliminar, crearSchemas, modificarSchemas };
}
