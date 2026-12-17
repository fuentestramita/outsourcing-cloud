import { z } from 'zod';

/** Dates travel as dd/mm/aaaa, the format the stored procedures convert (CLAUDE.md §3). */
const FORMATO = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** Real calendar date written as dd/mm/aaaa (rejects 31/02/2025). */
export function esFechaValida(valor: string): boolean {
  const partes = FORMATO.exec(valor);
  if (!partes) return false;
  const [dia, mes, ano] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    ano >= 1900 &&
    fecha.getUTCFullYear() === ano &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

/** Sortable key (aaaammdd) of a valid dd/mm/aaaa date. */
export const claveFecha = (valor: string): string =>
  `${valor.slice(6, 10)}${valor.slice(3, 5)}${valor.slice(0, 2)}`;

export const fechaSchema = z
  .string()
  .trim()
  .refine(esFechaValida, { error: 'Fecha no válida (dd/mm/aaaa)' });

const dos = (n: number) => String(n).padStart(2, '0');

/** A datetime column (read as UTC by mssql) written as dd/mm/aaaa; null gives ''. */
export function fechaDeDate(valor: Date | null): string {
  if (!valor) return '';
  return `${dos(valor.getUTCDate())}/${dos(valor.getUTCMonth() + 1)}/${String(valor.getUTCFullYear())}`;
}
