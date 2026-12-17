import sql from 'mssql';
import * as XLSX from 'xlsx';
import type { ProcInput } from '../../db/exec-proc.js';
import { digitoVerificador } from '../../shared/rut.js';
import type { Celda, FilaExcel } from './hoja.js';

/** A cell that cannot go to the procedure; the row is reported and not loaded. */
export class FilaError extends Error {}

/** Reads the cells of one row by position, as the carga*.asp pages did (arrCarga(col, i)). */
export class LectorFila {
  constructor(
    readonly fila: FilaExcel,
    private readonly titulos: readonly string[],
  ) {}

  celda(columna: number): Celda {
    return this.fila.celdas[columna] ?? null;
  }

  /** chkEmpty(valor, null): the cell as text, or null when empty. */
  texto(columna: number): string | null {
    const valor = this.celda(columna);
    return valor === null ? null : String(valor);
  }

  /** chkEmpty(valor, ""): the cell as text, or "" when empty. */
  textoVacio(columna: number): string {
    return this.texto(columna) ?? '';
  }

  /** A number for a numeric parameter; text that is not a number is an error of the row. */
  numero(columna: number): number | null {
    return this.numeroDe(this.celda(columna), columna);
  }

  /** A value already taken from `columna` (and maybe cleaned) as a number. */
  numeroDe(valor: Celda, columna: number): number | null {
    if (valor === null || typeof valor === 'number') return valor;
    const limpio = valor.trim();
    if (limpio === '') return null;
    if (/^-?\d+([.,]\d+)?$/.test(limpio)) return Number(limpio.replace(',', '.'));
    throw new FilaError(`${this.nombre(columna)}: "${limpio}" no es un número`);
  }

  /** UCase(valor) = "SI". */
  si(columna: number): boolean {
    return this.texto(columna)?.trim().toUpperCase() === 'SI';
  }

  /** Column letter and title, for messages: "Columna G (Fecha Recepción)". */
  nombre(columna: number): string {
    const titulo = this.titulos[columna];
    const letra = XLSX.utils.encode_col(columna);
    return titulo ? `Columna ${letra} (${titulo})` : `Columna ${letra}`;
  }
}

/** valor & "-" & digito, as the ASP builds a RUT from two cells (an empty one gives "-"). */
export const rutDe = (numero: string | null, digito: string | null) =>
  `${numero ?? ''}-${digito ?? ''}`;

/** replace(replace(valor, "N/A", ""), "N/I", ""). */
export const sinNoAplica = (valor: string) => valor.replaceAll('N/A', '').replaceAll('N/I', '');

/** chkEmpty: "" (or only spaces) becomes null. */
export const vacioANulo = (valor: string | null) =>
  valor === null || valor.trim() === '' ? null : valor;

/** DigitoRut of common/general.asp on the digits of the number. */
export const digitoRut = (numero: string) => digitoVerificador(numero.replace(/\D/g, ''));

// Procedure parameters. Text longer than the parameter is cut, as SQL Server does.
export const vc = (largo: number, valor: string | null): ProcInput => ({
  type: sql.VarChar(largo),
  value: valor === null ? null : valor.slice(0, largo),
});
export const numeric = (valor: number | null): ProcInput => ({
  type: sql.Numeric(18, 0),
  value: valor,
});
export const int = (valor: number | null): ProcInput => ({ type: sql.Int, value: valor });
export const smallint = (valor: number | null): ProcInput => ({
  type: sql.SmallInt,
  value: valor,
});
export const decimal = (precision: number, escala: number, valor: number | null): ProcInput => ({
  type: sql.Decimal(precision, escala),
  value: valor,
});
export const float = (valor: number | null): ProcInput => ({ type: sql.Float, value: valor });
export const bit = (valor: boolean | null): ProcInput => ({ type: sql.Bit, value: valor });
