import type { RequestHandler, Response } from 'express';
import { getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import {
  envioSchemas,
  generarSchemas,
  listaSchemas,
  vistaPreviaSchemas,
} from './archivo-registro.schemas.js';
import type { Archivo, ArchivoRegistroService } from './archivo-registro.service.js';

function enviarTexto(res: Response, { nombre, contenido }: Archivo) {
  res.setHeader('Content-Type', 'text/plain; charset=windows-1252');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  res.send(contenido);
}

export function createArchivoRegistroController(service: ArchivoRegistroService) {
  const pendientes: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, listaSchemas);
    const clienteId = getCliente(req).id;
    res.json(
      query.correlativo === undefined
        ? await service.pendientes(clienteId)
        : await service.envioListado(clienteId, query.correlativo, query.ano),
    );
  };

  const vistaPrevia: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, vistaPreviaSchemas);
    res.json(await service.vistaPrevia(getCliente(req).id, body.ids));
  };

  const generar: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, generarSchemas);
    enviarTexto(res, await service.generar(getCliente(req).id, body.ids, body.correlativo));
  };

  const envio: RequestHandler = async (req, res) => {
    const { params, query } = getValidated(res, envioSchemas);
    enviarTexto(res, await service.envio(getCliente(req).id, params.correlativo, query.ano));
  };

  return { pendientes, vistaPrevia, generar, envio };
}
