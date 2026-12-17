import { ppuConDigito } from '../../shared/ppu.js';
import type { HistoricoCargaRepository, HistoricoRow } from './historico-carga.repository.js';
import type { ListaHistoricoQuery } from './historico-carga.schemas.js';

export interface CargaHistorica {
  id: number;
  producto: string;
  productoNombre: string;
  /** dd/mm/aaaa hh:mm:ss */
  fechaCarga: string;
  /** With check digit, as the ASP shows it. */
  ppu: string;
  nroOperacion: string;
  nroFactura: string;
  correlativoCarga: number | null;
  /** Delivery found in Maestro for the same product, operation and invoice (null if none). */
  entrega: { ppu: string; numero: string; fecha: string } | null;
}

export interface PaginaHistorico {
  items: CargaHistorica[];
  total: number;
  page: number;
  pageSize: number;
}

function toCarga(r: HistoricoRow): CargaHistorica {
  const hayEntrega = r.PPUEntrega !== null || r.CorrelativoEntrega !== null;
  return {
    id: r.HistoricoCargaID,
    producto: r.TipoSolicitudID ?? '',
    productoNombre: r.TipoSolicitud ?? '',
    fechaCarga: r.FechaCarga ?? '',
    ppu: ppuConDigito(r.PPUCarga),
    nroOperacion: r.NroOperacion ?? '',
    nroFactura: r.NroFactura === null ? '' : String(r.NroFactura),
    correlativoCarga: r.CorrelativoCarga,
    entrega: hayEntrega
      ? {
          ppu: r.PPUEntrega ?? '',
          // The ASP shows "<correlativo> / <año>".
          numero:
            r.CorrelativoEntrega === null
              ? ''
              : `${String(r.CorrelativoEntrega)} / ${String(r.AnoCorrelativo ?? '')}`.trim(),
          fecha: r.FechaEntrega ?? '',
        }
      : null,
  };
}

export function createHistoricoCargaService(repository: HistoricoCargaRepository) {
  return {
    async lista(clienteId: number, q: ListaHistoricoQuery): Promise<PaginaHistorico> {
      const { rows, total } = await repository.lista({
        clienteId,
        producto: q.producto ?? '',
        ano: q.ano,
        ppu: q.ppu ?? '',
        nroOperacion: q.nroOperacion ?? '-1',
        nroFactura: q.nroFactura ?? '-1',
        correlativo: q.correlativo ?? -1,
        desde: q.desde ?? '',
        // As the ASP: without an end date the range is the start date alone.
        hasta: q.hasta ?? q.desde ?? '',
        page: q.page,
        pageSize: q.pageSize,
      });
      return { items: rows.map(toCarga), total, page: q.page, pageSize: q.pageSize };
    },
  };
}

export type HistoricoCargaService = ReturnType<typeof createHistoricoCargaService>;
