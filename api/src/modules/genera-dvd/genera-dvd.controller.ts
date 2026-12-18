import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { excelSchemas, zipSchemas } from './genera-dvd.schemas.js';
import type { GeneraDvdService } from './genera-dvd.service.js';

export function createGeneraDvdController(service: GeneraDvdService) {
  const excel: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, excelSchemas);
    await service.excel(res, getCliente(req).id, query);
  };

  const zip: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, zipSchemas);
    const resultado = await service.zip(contextoCliente(req, 'generaDvd.generar'), body);
    if (resultado.descarga)
      req.log.info({ recurso: 'zip', archivos: resultado.archivos }, 'descarga autorizada');
    res.set('Cache-Control', 'no-store').json(resultado);
  };

  return { excel, zip };
}
