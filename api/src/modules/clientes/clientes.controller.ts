import type { RequestHandler } from 'express';
import type { ClientesService } from './clientes.service.js';

export function createClientesController(clientes: ClientesService) {
  const listaActivos: RequestHandler = async (_req, res) => {
    res.json({ items: await clientes.activos() });
  };
  return { listaActivos };
}
