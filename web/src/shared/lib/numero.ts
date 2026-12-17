/** Chilean number format: dot for thousands, comma for decimals. */

const formatos = new Map<number, Intl.NumberFormat>();

/** Number with thousands separator and a fixed number of decimals ("1.234.567", "3.100,25"). */
export function formatoNumero(valor: number, decimales = 0): string {
  let formato = formatos.get(decimales);
  if (!formato) {
    formato = new Intl.NumberFormat('es-CL', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    });
    formatos.set(decimales, formato);
  }
  return formato.format(valor);
}

/** Mask while typing a whole amount: keeps digits and adds the dots, "1234567" → "1.234.567". */
export function formatearMiles(valor: string, maxDigitos = 9): string {
  const digitos = valor
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, maxDigitos);
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Whole amount typed with dots; empty is 0. */
export const deMiles = (valor: string): number =>
  valor === '' ? 0 : Number(valor.replaceAll('.', ''));
