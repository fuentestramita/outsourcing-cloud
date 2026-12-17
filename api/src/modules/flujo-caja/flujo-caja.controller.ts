import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { enviarExcelTablas, hoyChile } from '../../shared/excel.js';
import {
  costosSchemas,
  grabarCostosSchemas,
  reporteSchemas,
  ufSchemas,
} from './flujo-caja.schemas.js';
import { tablasExcel, type FlujoCajaService } from './flujo-caja.service.js';

const RECURSO = 'flujoCaja';

export function createFlujoCajaController(service: FlujoCajaService) {
  const clientes: RequestHandler = async (_req, res) => {
    res.json({ items: await service.clientes() });
  };

  const reporte: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, reporteSchemas);
    res.json(await service.reporte(query));
  };

  const excel: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, reporteSchemas);
    const [datos, { costos }] = await Promise.all([
      service.reporte(query),
      service.costos(query.ano),
    ]);
    await enviarExcelTablas(
      res,
      `FlujoCaja${hoyChile()}.xlsx`,
      'Flujo de Caja',
      tablasExcel(datos, costos),
    );
  };

  const costos: RequestHandler = async (_req, res) => {
    const { query } = getValidated(res, costosSchemas);
    res.json(await service.costos(query.ano));
  };

  const grabarCostos: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, grabarCostosSchemas);
    const resultado = await service.grabarCostos(body);
    req.log.info({ recurso: RECURSO, ano: body.ano, ...resultado }, 'costos mensuales grabados');
    res.json(resultado);
  };

  const grabarUf: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, ufSchemas);
    await service.grabarUf(body);
    req.log.info({ recurso: RECURSO, mes: body.mes, ano: body.ano }, 'valor UF grabado');
    res.status(204).end();
  };

  return { clientes, reporte, excel, costos, grabarCostos, grabarUf };
}
