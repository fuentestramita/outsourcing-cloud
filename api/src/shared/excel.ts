import type { Response } from 'express';
import ExcelJS from 'exceljs';

export interface ColumnaExcel<T> {
  titulo: string;
  /** Approximate width in characters. */
  ancho: number;
  /** Excel number format, e.g. '#,##0'. */
  formato?: string;
  valor: (fila: T) => string | number | null;
}

const NOMBRE_ARCHIVO = /^[\w.-]+\.xlsx$/;

/**
 * Streams an .xlsx file to the response (CLAUDE.md §5.12: generated on the server, never written
 * to disk). `filas` may be an async iterable that reads the database in blocks: the first row is
 * read before the headers are sent, so an error there still becomes a JSON answer. A later error
 * aborts the download (the error handler closes the connection).
 */
export async function enviarExcel<T>(
  res: Response,
  archivo: string,
  hoja: string,
  columnas: readonly ColumnaExcel<T>[],
  filas: Iterable<T> | AsyncIterable<T>,
): Promise<void> {
  if (!NOMBRE_ARCHIVO.test(archivo)) throw new Error(`Invalid file name: ${archivo}`);
  const iterador =
    Symbol.asyncIterator in filas ? filas[Symbol.asyncIterator]() : filas[Symbol.iterator]();
  let actual = await iterador.next();

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${archivo}"`);

  const libro = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });
  const sheet = libro.addWorksheet(hoja, { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = columnas.map((c, i) => ({
    key: String(i),
    width: c.ancho,
    ...(c.formato ? { style: { numFmt: c.formato } } : {}),
  }));

  const encabezado = sheet.addRow(columnas.map((c) => c.titulo));
  encabezado.font = { bold: true };
  encabezado.commit();
  while (actual.done !== true) {
    const fila = actual.value;
    sheet.addRow(columnas.map((c) => c.valor(fila))).commit();
    actual = await iterador.next();
  }
  sheet.commit();
  await libro.commit();
}

/** A cell that spans several columns (merged). */
export interface CeldaCombinada {
  texto?: string;
  valor?: number;
  columnas: number;
}
export type CeldaExcel = string | number | null | CeldaCombinada;

/** A small table with a title, header rows, body rows and total rows (in bold). */
export interface TablaExcel {
  titulo: string;
  encabezados: CeldaExcel[][];
  filas: CeldaExcel[][];
  pie?: CeldaExcel[][];
}

/**
 * Sends several small tables one under another in one sheet, as the ASP reports printed them.
 * Numbers use `formato`. For long lists use `enviarExcel`, which streams.
 */
export async function enviarExcelTablas(
  res: Response,
  archivo: string,
  hoja: string,
  tablas: readonly TablaExcel[],
  formato = '#,##0',
): Promise<void> {
  if (!NOMBRE_ARCHIVO.test(archivo)) throw new Error(`Invalid file name: ${archivo}`);
  const libro = new ExcelJS.Workbook();
  const sheet = libro.addWorksheet(hoja);
  sheet.getColumn(1).width = 24;

  const escribir = (celdas: CeldaExcel[], negrita: boolean) => {
    const fila = sheet.addRow([]);
    let columna = 1;
    for (const celda of celdas) {
      const destino = fila.getCell(columna);
      const ancho = celda !== null && typeof celda === 'object' ? celda.columnas : 1;
      destino.value =
        celda !== null && typeof celda === 'object' ? (celda.valor ?? celda.texto ?? null) : celda;
      if (typeof destino.value === 'number') destino.numFmt = formato;
      if (ancho > 1) {
        sheet.mergeCells(fila.number, columna, fila.number, columna + ancho - 1);
        destino.alignment = { horizontal: 'center' };
      }
      if (negrita) destino.font = { bold: true };
      columna += ancho;
    }
  };

  tablas.forEach((tabla, i) => {
    if (i > 0) sheet.addRow([]);
    sheet.addRow([tabla.titulo]).font = { bold: true, size: 12 };
    for (const fila of tabla.encabezados) escribir(fila, true);
    for (const fila of tabla.filas) escribir(fila, false);
    for (const fila of tabla.pie ?? []) escribir(fila, true);
  });
  for (let c = 2; c <= sheet.columnCount; c++) sheet.getColumn(c).width = 14;

  const buffer = await libro.xlsx.writeBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${archivo}"`);
  res.send(Buffer.from(buffer));
}

/** Today in Chile as aaaammdd, for file names (the API may run in another time zone). */
export function hoyChile(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' })
    .format(now)
    .replaceAll('-', '');
}
