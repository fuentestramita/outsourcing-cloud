import { NotFoundError } from '../../shared/errors.js';
import { hoyChile } from '../../shared/excel.js';
import { ppuConDigito } from '../../shared/ppu.js';
import { construirHoja, type HojaEntrega } from './reporte-entregas.hoja.js';
import type { EntregaRow, ReporteEntregasRepository } from './reporte-entregas.repository.js';
import { TODOS, type HojaParams, type ListaEntregasQuery } from './reporte-entregas.schemas.js';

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

/** Today in Chile, dd/mm/aaaa. */
function hoy(): string {
  const fecha = hoyChile();
  return `${fecha.slice(6)}/${fecha.slice(4, 6)}/${fecha.slice(0, 4)}`;
}

/** "entrega_<N°>_<cliente>_<año>.docx", as the ASP named it, with letters any system accepts. */
export function nombreWord(cliente: string, { nroEntrega, ano }: HojaParams): string {
  const limpio = cliente
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9.-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `entrega_${String(nroEntrega)}_${limpio}_${String(ano)}.docx`;
}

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

    /** Sheet of a delivery already made; only reads. */
    async hoja(
      cliente: { id: number; nombre: string },
      { producto, nroEntrega, ano }: HojaParams,
      destino: 'word' | 'imprimir',
    ): Promise<HojaEntrega> {
      const filas = await repository.hoja(cliente.id, producto, nroEntrega, ano);
      const numero = `${String(nroEntrega)}-${String(ano)}`;
      if (filas.length === 0) throw new NotFoundError(`No hay datos para la entrega ${numero}`);
      return construirHoja(producto, destino, filas, {
        numero,
        cliente: cliente.nombre,
        fecha: hoy(),
      });
    },
  };
}

export type ReporteEntregasService = ReturnType<typeof createReporteEntregasService>;
