// Same rules as api/src/shared/fecha.ts (sharing code between api and web is pending, CLAUDE.md §9.4).
/** Dates are written dd/mm/aaaa, the format the stored procedures expect. */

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

/** Sortable key (aaaammdd) of a dd/mm/aaaa date. */
export const claveFecha = (valor: string): string =>
  `${valor.slice(6, 10)}${valor.slice(3, 5)}${valor.slice(0, 2)}`;

/** Mask while typing: keeps digits and adds the slashes, "01032025" → "01/03/2025". */
export function formatearFecha(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}
