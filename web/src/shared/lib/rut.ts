// Copy of api/src/shared/rut.ts (sharing code between api and web is pending, CLAUDE.md §9.4).
/** Chilean RUT helpers. The login user name is a RUT written as 8.956.722-K. */

/** Digits and check digit only, upper case: "8.956.722-k" → "8956722K". */
export function limpiarRut(value: string): string {
  return value.replace(/[^0-9kK]/g, '').toUpperCase();
}

/** Check digit (mod 11) of the number part. */
export function digitoVerificador(numero: string): string {
  let suma = 0;
  let factor = 2;
  for (let i = numero.length - 1; i >= 0; i--) {
    suma += Number(numero[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/** Valid RUT in any common writing (with or without dots, with or without dash). */
export function esRutValido(value: string): boolean {
  const limpio = limpiarRut(value);
  if (!/^\d{7,8}[0-9K]$/.test(limpio) || limpio.startsWith('0')) return false;
  return digitoVerificador(limpio.slice(0, -1)) === limpio.slice(-1);
}

/** Writes a RUT the way users store it: "8956722k" → "8.956.722-K". */
export function formatearRut(value: string): string {
  const limpio = limpiarRut(value);
  if (limpio.length < 2) return limpio;
  const numero = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${numero}-${limpio.slice(-1)}`;
}
