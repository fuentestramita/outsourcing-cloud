import { NotFoundError } from '../../shared/errors.js';
import {
  TODOS_PENDIENTES,
  type DespachoCorreoRepository,
  type DespachoRow,
} from './despacho-correo.repository.js';
import type { ReimpresionQuery } from './despacho-correo.schemas.js';
import { aHoja, type HojaDespacho } from './hoja.js';

export interface DespachoReimpresion {
  id: number;
  producto: string;
  ppu: string;
}

export interface PaginaReimpresion {
  items: DespachoReimpresion[];
  total: number;
  page: number;
  pageSize: number;
}

export function createDespachoCorreoService(repository: DespachoCorreoRepository) {
  /**
   * As printDespachoCorreo.asp: every sheet shown is marked as dispatched by mail when the print
   * view is generated (user decision, 2026-12-16), Maestro rows with spLimpiaDespachoCorreo and
   * MaestroDocumentos rows with spLimpiaDespachoCorreoDocumento. The ASP has no branch for other
   * products: they are not marked.
   */
  async function imprimir(rows: DespachoRow[]): Promise<{ hojas: HojaDespacho[] }> {
    for (const r of rows) {
      if (r.TipoSolicitudID === 'P' || r.TipoSolicitudID === 'T') {
        await repository.limpiar(r.MaestroID);
      } else if (r.TipoSolicitudID === 'Z') {
        await repository.limpiarDocumento(r.MaestroID);
      }
    }
    return { hojas: rows.map(aHoja) };
  }

  return {
    /** Pending sheets of every client, without marking them. */
    async pendientes(): Promise<{ total: number }> {
      const rows = await repository.despachos(TODOS_PENDIENTES);
      return { total: rows.length };
    },

    /** Mass print: the pending sheets of every client, as the ASP. */
    async masivo(): Promise<{ hojas: HojaDespacho[] }> {
      return imprimir(await repository.despachos(TODOS_PENDIENTES));
    },

    async reimpresion(clienteId: number, q: ReimpresionQuery): Promise<PaginaReimpresion> {
      const { rows, total } = await repository.lista(clienteId, q);
      return {
        items: rows.map((r) => ({
          id: r.MaestroID,
          producto: r.TipoSolicitud?.trim() ?? '',
          // As pagPrintDespachoCorreo.asp: without check digit.
          ppu: r.PPU?.trim() ?? '',
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
      };
    },

    /**
     * Re-print as the ASP (user decision, 2026-12-16): spSelDespachosImpresion by ID, which may
     * also return a MaestroDocumentos row with the same number, and the sheets are marked again.
     * The Maestro row must belong to the active client; otherwise 404.
     */
    async reimprimir(clienteId: number, maestroId: number): Promise<{ hojas: HojaDespacho[] }> {
      const rows = await repository.despachos(maestroId);
      const propio = rows.some((r) => r.TipoSolicitudID !== 'Z' && r.ClienteID === clienteId);
      if (!propio) throw new NotFoundError('Despacho no encontrado');
      return imprimir(rows);
    },
  };
}

export type DespachoCorreoService = ReturnType<typeof createDespachoCorreoService>;
