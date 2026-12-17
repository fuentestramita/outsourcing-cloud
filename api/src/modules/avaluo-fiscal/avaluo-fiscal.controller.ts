import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { enviarExcel, hoyChile } from '../../shared/excel.js';
import { listaSchemas } from './avaluo-fiscal.schemas.js';
import { COLUMNAS_EXCEL, type AvaluoFiscalService } from './avaluo-fiscal.service.js';

export function createAvaluoFiscalController(service: AvaluoFiscalService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(getCliente(req).id, query));
  };

  const excel: RequestHandler = async (req, res) => {
    const filas = await service.excel(getCliente(req).id);
    await enviarExcel(
      res,
      `AvaluoFiscal${hoyChile()}.xlsx`,
      'Avalúo fiscal',
      COLUMNAS_EXCEL,
      filas,
    );
  };

  return { lista, excel };
}
