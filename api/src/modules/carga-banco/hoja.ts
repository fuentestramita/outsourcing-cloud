import * as XLSX from 'xlsx';
import { ValidationError } from '../../shared/errors.js';

/** A cell as the carga*.asp pages saw it: text, number, a date as dd/mm/aaaa, or empty. */
export type Celda = string | number | null;

export interface FilaExcel {
  /** Row number in Excel (the header is row 1), to show to the user. */
  numero: number;
  celdas: Celda[];
}

export interface HojaExcel {
  titulos: string[];
  filas: FilaExcel[];
}

/** Far above any bank file; keeps one request bounded. */
export const MAX_FILAS = 20_000;

/** The part of SheetJS number formats used here (its types declare SSF as any). */
interface FormatosNumero {
  is_date(formato: string): boolean;
  parse_date_code(valor: number): { y: number; m: number; d: number };
}
const SSF = XLSX.SSF as FormatosNumero;

const dos = (n: number) => String(n).padStart(2, '0');

function leerCelda(celda: XLSX.CellObject | undefined): Celda {
  if (!celda) return null;
  switch (celda.t) {
    case 'n': {
      const valor = celda.v as number;
      if (celda.z !== undefined && SSF.is_date(String(celda.z))) {
        const fecha = SSF.parse_date_code(valor);
        return `${dos(fecha.d)}/${dos(fecha.m)}/${String(fecha.y)}`;
      }
      return valor;
    }
    case 's': {
      const texto = String(celda.v);
      return texto.trim() === '' ? null : texto;
    }
    case 'b':
      return celda.v ? 'SI' : 'NO';
    default:
      return null;
  }
}

/**
 * Reads the sheet the ASP read ("Hoja1", or the first one) with the Excel driver's rules: the
 * first row holds the titles and every later row is data, read by column position. Rows with
 * every cell empty are skipped. Accepts .xls and .xlsx.
 */
/** .xlsx is a ZIP file; .xls (Excel 97-2003) an OLE compound file. Anything else is refused. */
const FIRMAS = [Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from([0xd0, 0xcf, 0x11, 0xe0])];

const archivoInvalido = () =>
  new ValidationError([{ path: 'archivo', message: 'El archivo no es un Excel válido' }]);

export function leerHoja(archivo: Buffer): HojaExcel {
  if (!FIRMAS.some((firma) => archivo.subarray(0, firma.length).equals(firma))) {
    throw archivoInvalido();
  }
  let libro: XLSX.WorkBook;
  try {
    libro = XLSX.read(archivo, { type: 'buffer', cellNF: true, cellDates: false, dense: false });
  } catch {
    throw archivoInvalido();
  }
  const nombre = libro.SheetNames.includes('Hoja1') ? 'Hoja1' : libro.SheetNames[0];
  const hoja = nombre === undefined ? undefined : libro.Sheets[nombre];
  const ref = hoja?.['!ref'];
  if (!hoja || !ref) return { titulos: [], filas: [] };

  const rango = XLSX.utils.decode_range(ref);
  const columnas = rango.e.c + 1;
  const celdasDe = (r: number) =>
    Array.from({ length: columnas }, (_, c) =>
      leerCelda(hoja[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined),
    );

  const titulos = celdasDe(rango.s.r).map((t) => (t === null ? '' : String(t).trim()));
  const filas: FilaExcel[] = [];
  for (let r = rango.s.r + 1; r <= rango.e.r; r++) {
    const celdas = celdasDe(r);
    if (celdas.every((c) => c === null)) continue;
    if (filas.length >= MAX_FILAS) {
      throw new ValidationError([
        { path: 'archivo', message: `El archivo tiene más de ${String(MAX_FILAS)} filas` },
      ]);
    }
    filas.push({ numero: r + 1, celdas });
  }
  return { titulos, filas };
}
