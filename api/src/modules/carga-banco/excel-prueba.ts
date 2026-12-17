import * as XLSX from 'xlsx';

/** Builds an Excel file in memory for the tests (row 1 = titles). */
export function excelDePrueba(
  filas: unknown[][],
  { formato = 'xlsx', hoja = 'Hoja1' }: { formato?: 'xlsx' | 'biff8'; hoja?: string } = {},
): Buffer {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas, { cellDates: true }), hoja);
  return XLSX.write(libro, { type: 'buffer', bookType: formato }) as Buffer;
}
