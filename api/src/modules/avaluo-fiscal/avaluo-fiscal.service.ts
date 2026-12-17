import type { ColumnaExcel } from '../../shared/excel.js';
import type { AvaluoFiscalRepository, AvaluoRow } from './avaluo-fiscal.repository.js';
import type { ListaAvaluoQuery } from './avaluo-fiscal.schemas.js';

export interface PaginaAvaluos {
  items: AvaluoRow[];
  total: number;
  page: number;
  pageSize: number;
}

/** Same headers and columns as the file of lstAvaluoFiscal.asp, now as a real .xlsx. */
export const COLUMNAS_EXCEL: readonly ColumnaExcel<AvaluoRow>[] = [
  { titulo: 'PPU', ancho: 10, valor: (f) => f.ppu },
  { titulo: 'Nro.Operacion', ancho: 16, valor: (f) => f.nroOperacion },
  { titulo: 'Avaluo Fiscal', ancho: 16, formato: '#,##0', valor: (f) => f.avaluoFiscal },
  { titulo: 'Tasa', ancho: 8, formato: '0.0', valor: (f) => f.tasa },
  { titulo: 'Derecho Municipal', ancho: 18, formato: '#,##0', valor: (f) => f.derechoMunicipal },
];

// The procedure does not order: by plate, then operation, so pages and the file are stable.
const porPpu = (a: AvaluoRow, b: AvaluoRow) =>
  a.ppu.localeCompare(b.ppu) || a.nroOperacion.localeCompare(b.nroOperacion);

export function createAvaluoFiscalService(repository: AvaluoFiscalRepository) {
  const todas = async (clienteId: number) => (await repository.lista(clienteId)).sort(porPpu);

  return {
    /** ~20,000 rows and ~0.1 s for the largest client in the local copy: paged here. */
    async lista(clienteId: number, query: ListaAvaluoQuery): Promise<PaginaAvaluos> {
      const filas = await todas(clienteId);
      const inicio = (query.page - 1) * query.pageSize;
      return {
        items: filas.slice(inicio, inicio + query.pageSize),
        total: filas.length,
        page: query.page,
        pageSize: query.pageSize,
      };
    },

    /** Every row, for the Excel file. */
    excel: todas,
  };
}

export type AvaluoFiscalService = ReturnType<typeof createAvaluoFiscalService>;
