import type { RequestHandler } from 'express';
import { getValidated } from '../../middleware/validate.js';
import { contextoCliente } from '../archivos/archivos.contexto.js';
import { buscarSchemas } from './pdf-entrega.schemas.js';
import type { PdfEntregaService } from './pdf-entrega.service.js';

export function createPdfEntregaController(service: PdfEntregaService) {
  const buscar: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, buscarSchemas);
    res.json(await service.buscar(contextoCliente(req, 'pdfEntrega.ver'), query));
  };

  return { buscar };
}
