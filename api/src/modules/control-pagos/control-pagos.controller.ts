import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { enviarExcel, hoyChile } from '../../shared/excel.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import {
  cobrosSchemas,
  excelSchemas,
  listaSchemas,
  reembolsoSchemas,
} from './control-pagos.schemas.js';
import { columnasExcel, vistaDe, type ControlPagosService } from './control-pagos.service.js';

const RECURSO = 'controlPago';
const ARCHIVO = { reembolso: 'Reembolso', cobros: 'Cobros' } as const;

export function createControlPagosController(service: ControlPagosService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(contextoCliente(req, 'controlPagos.ver'), query));
  };

  const excel: RequestHandler = async (req, res) => {
    const { params, query } = getValidated(res, excelSchemas);
    const nombre = ARCHIVO[params.modo];
    await enviarExcel(
      res,
      `ControlPagos${nombre}${hoyChile()}.xlsx`,
      nombre,
      columnasExcel(vistaDe(query), params.modo),
      service.excel(getCliente(req).id, query),
    );
  };

  const reembolso: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, reembolsoSchemas);
    const resultado = await service.asignarReembolso(getCliente(req).id, body.filtros, body.datos);
    req.log.info({ recurso: RECURSO, asignados: resultado.asignados }, 'reembolso asignado');
    res.json(resultado);
  };

  const cobro: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, cobrosSchemas);
    const resultado = await service.asignarCobro(getCliente(req).id, body.filtros, body.datos);
    req.log.info({ recurso: RECURSO, asignados: resultado.asignados }, 'cobro asignado');
    res.json(resultado);
  };

  return { lista, excel, reembolso, cobro };
}
