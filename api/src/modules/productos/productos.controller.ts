import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { enviarExcel, hoyChile } from '../../shared/excel.js';
import { EXCEL_ETIQUETAS, EXCEL_PRETT } from './productos.columnas.js';
import {
  asignarSchemas,
  DESPACHO_CORREO,
  eliminarSchemas,
  etiquetasSchemas,
  excelSchemas,
  listaSchemas,
  prettSchemas,
} from './productos.schemas.js';
import { EXCEL, EXCEL_DESPACHO } from './productos.columnas.js';
import { vistaDe, type ProductosService } from './productos.service.js';

const RECURSO = 'producto';

export function createProductosController(service: ProductosService) {
  const estados: RequestHandler = async (_req, res) => {
    res.json({ items: await service.estados() });
  };

  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(contextoCliente(req, 'productos.ver'), query));
  };

  const excel: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, excelSchemas);
    const clienteId = getCliente(req).id;
    const archivo = `Maestro${hoyChile()}.xlsx`;
    const vista = vistaDe(query);
    if (vista === DESPACHO_CORREO) {
      await enviarExcel(
        res,
        archivo,
        'Maestro',
        EXCEL_DESPACHO,
        service.excelDespacho(clienteId, query),
      );
      return;
    }
    await enviarExcel(res, archivo, 'Maestro', EXCEL[vista], service.excel(clienteId, query));
  };

  const prett: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, prettSchemas);
    await enviarExcel(
      res,
      `Prett${hoyChile()}.xlsx`,
      'PRETT',
      EXCEL_PRETT,
      service.prett(getCliente(req).id, query),
    );
  };

  const etiquetas: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, etiquetasSchemas);
    await enviarExcel(
      res,
      `Etiquetas${hoyChile()}.xlsx`,
      'Etiquetas',
      EXCEL_ETIQUETAS,
      await service.etiquetas(getCliente(req).id, query),
    );
  };

  const eliminar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, eliminarSchemas);
    const resultado = await service.eliminar(getCliente(req).id, body.ids);
    req.log.info({ recurso: RECURSO, eliminados: resultado.eliminados }, 'productos eliminados');
    res.json(resultado);
  };

  const asignar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, asignarSchemas);
    const resultado = await service.asignar(getCliente(req).id, body.filtros, body.datos);
    req.log.info({ recurso: RECURSO, asignados: resultado.asignados }, 'productos asignados');
    res.json(resultado);
  };

  return { estados, lista, excel, prett, etiquetas, eliminar, asignar };
}
