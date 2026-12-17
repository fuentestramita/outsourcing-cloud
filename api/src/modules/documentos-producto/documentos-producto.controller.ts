import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import {
  crearSchemas,
  idSchemas,
  listaSchemas,
  modificarSchemas,
} from './documentos-producto.schemas.js';
import type { DocumentosProductoService } from './documentos-producto.service.js';

/** HTTP ↔ service. `recurso` names the entity in the logs (e.g. "propuesta"). */
export function createDocumentosProductoController(
  service: DocumentosProductoService,
  recurso: string,
) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    const items = await service.lista(getCliente(req).id, query.producto);
    res.json({ items, total: items.length });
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

  return { lista, obtener, crear, modificar, eliminar };
}
