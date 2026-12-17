import type { ColumnaExcel } from '../../shared/excel.js';
import type { ChileExpressRepository, ChileExpressRow } from './chile-express.repository.js';

const texto = (valor: string | null) => valor?.trim() ?? '';

/**
 * Columns of CHILEEXPRESS.xls, with the ASP headers and order. The last six are in the header
 * but the ASP never filled them (they were commented out): they stay empty.
 */
export const COLUMNAS_EXCEL: readonly ColumnaExcel<ChileExpressRow>[] = [
  { titulo: 'PRODUCTO', ancho: 10, valor: (f) => f.PRODUCTO },
  { titulo: 'SERVICIO', ancho: 10, valor: (f) => f.SERVICIO },
  { titulo: 'DESTINO', ancho: 20, valor: (f) => texto(f.DESTINO) },
  { titulo: 'PESO', ancho: 8, formato: '0.0', valor: (f) => f.PESO },
  { titulo: 'DESTINATARIO', ancho: 36, valor: (f) => texto(f.DESTINATARIO) },
  { titulo: 'CALLE', ancho: 30, valor: (f) => texto(f.CALLE) },
  { titulo: 'NUMERO', ancho: 10, valor: (f) => texto(f.NUMERO) },
  { titulo: 'COMPLEMENTO', ancho: 16, valor: (f) => texto(f.COMPLEMENTO) },
  { titulo: 'REFERENCIA', ancho: 16, valor: (f) => texto(f.REFERENCIA) },
  ...['ALTO', 'ANCHO', 'LARGO', 'CARGOEMPRESA', 'VALOR', 'CASILLA'].map((titulo) => ({
    titulo,
    ancho: 10,
    valor: () => null,
  })),
];

export function createChileExpressService(repository: ChileExpressRepository) {
  return {
    /** How many documents the file will have, for the screen. */
    async resumen(): Promise<{ total: number }> {
      return { total: (await repository.lista()).length };
    },

    /** Every row: a few thousand, read at once. */
    excel: () => repository.lista(),
  };
}

export type ChileExpressService = ReturnType<typeof createChileExpressService>;
