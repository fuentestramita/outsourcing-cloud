import type { RequestHandler } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { hojaSchemas, listaSchemas } from './reporte-entregas.schemas.js';
import { nombreWord, type ReporteEntregasService } from './reporte-entregas.service.js';
import { wordEntrega } from './reporte-entregas.word.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function createReporteEntregasController(service: ReporteEntregasService) {
  const lista: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    res.json(await service.lista(getCliente(req).id, query));
  };

  const hoja: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, hojaSchemas);
    res.json(await service.hoja(getCliente(req), params, 'imprimir'));
  };

  const word: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, hojaSchemas);
    const cliente = getCliente(req);
    const archivo = await wordEntrega(await service.hoja(cliente, params, 'word'));
    res.setHeader('Content-Type', DOCX);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${nombreWord(cliente.nombre, params)}"`,
    );
    res.send(archivo);
  };

  return { lista, hoja, word };
}
