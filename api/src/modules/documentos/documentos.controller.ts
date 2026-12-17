import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { enviarExcel, hoyChile } from '../../shared/excel.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  asignarSchemas,
  buscarSchemas,
  crearSchemas,
  direccionSchemas,
  excelSchemas,
  idSchemas,
  listaSchemas,
  modificarSchemas,
} from './documentos.schemas.js';
import { COLUMNAS_EXCEL, type DocumentosService } from './documentos.service.js';

const RECURSO = 'documento';

export function createDocumentosController(service: DocumentosService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(contextoCliente(req, 'documentos.ver'), query));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.archivos(contextoCliente(req, 'documentos.ver'), params.id));
  };

  const excel: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, excelSchemas);
    await enviarExcel(
      res,
      `Documentos${hoyChile()}.xlsx`,
      'Documentos',
      COLUMNAS_EXCEL,
      service.excel(query),
    );
  };

  const obtener: RequestHandler = async (_req, res) => {
    const { params } = getValidated(res, idSchemas);
    res.json(await service.obtener(params.id));
  };

  const buscar: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, buscarSchemas);
    res.json(await service.buscar(query.nroOperacion));
  };

  const crear: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, crearSchemas);
    const documento = await service.crear(getCliente(req).id, body);
    req.log.info({ recurso: RECURSO, id: documento.id }, 'creado');
    res.status(201).json(documento);
  };

  const modificar: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, modificarSchemas);
    res.json(await service.modificar(getCliente(req).id, params.id, body));
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, idSchemas);
    await service.eliminar(params.id);
    req.log.info({ recurso: RECURSO, id: params.id }, 'eliminado');
    res.status(204).end();
  };

  const observaciones: RequestHandler = async (_req, res) => {
    res.json({ items: await service.observaciones() });
  };

  const direccion: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, direccionSchemas);
    res.json({ direccion: await service.direccion(query.rut) });
  };

  const asignar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, asignarSchemas);
    const resultado = await service.asignarChileExpress(body.ids, body.claveCorreo);
    req.log.info(
      { recurso: RECURSO, ids: body.ids.length, actualizados: resultado.actualizados },
      'código ChileExpress asignado',
    );
    res.json(resultado);
  };

  return {
    lista,
    excel,
    obtener,
    archivos,
    buscar,
    crear,
    modificar,
    eliminar,
    observaciones,
    direccion,
    asignar,
  };
}
