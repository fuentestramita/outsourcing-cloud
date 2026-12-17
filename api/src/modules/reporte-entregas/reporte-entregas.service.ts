import { ppuConDigito } from '../../shared/ppu.js';
import type { EntregaRow, ReporteEntregasRepository } from './reporte-entregas.repository.js';
import { TODOS, type ListaEntregasQuery } from './reporte-entregas.schemas.js';

export interface Entrega {
  id: number;
  /** Position in the whole list (the "#" column of the ASP). */
  numero: number;
  /** "<correlativo>/<año>", empty when there is no delivery number (as the ASP). */
  correlativo: string;
  /** With check digit, as the ASP shows it. */
  ppu: string;
  fechaRecepcion: string;
  fechaEntrega: string;
  nroFactura: string;
  nroOperacion: string;
}

export interface PaginaEntregas {
  items: Entrega[];
  total: number;
  page: number;
  pageSize: number;
}

const correlativo = (r: EntregaRow) =>
  r.CorrelativoEntrega === null || r.CorrelativoEntrega === 0
    ? ''
    : `${String(r.CorrelativoEntrega)}/${r.AnoCorrelativo === null ? '' : String(r.AnoCorrelativo)}`;

export function createReporteEntregasService(repository: ReporteEntregasRepository) {
  return {
    async lista(clienteId: number, q: ListaEntregasQuery): Promise<PaginaEntregas> {
      const { rows, total } = await repository.lista({
        clienteId,
        producto: q.producto,
        ano: q.ano === TODOS ? -1 : q.ano,
        nroEntrega: q.nroEntrega ?? -1,
        fechaEntrega: q.fechaEntrega ?? '',
        fechaRecepcion: q.fechaRecepcion ?? '',
        page: q.page,
        pageSize: q.pageSize,
      });
      const inicio = (q.page - 1) * q.pageSize;
      return {
        items: rows.map((r, i) => ({
          id: r.MaestroID,
          numero: inicio + i + 1,
          correlativo: correlativo(r),
          ppu: ppuConDigito(r.PPU),
          fechaRecepcion: r.FechaRecepcionBanco ?? '',
          fechaEntrega: r.FechaEntrega ?? '',
          nroFactura: r.NroFactura === null ? '' : String(r.NroFactura),
          nroOperacion: r.NroOperacion ?? '',
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
      };
    },
  };
}

export type ReporteEntregasService = ReturnType<typeof createReporteEntregasService>;
