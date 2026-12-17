// Copy of api/src/shared/ppu*.ts (sharing code between api and web is a pending decision).
import { LETRAS_PPU } from './ppu-letras';

/*
 * Check digit of a PPU (vehicle plate), ported from validaPPU in common/general.asp. Three formats,
 * told apart by how many digits the plate has:
 *   4 digits (old plates, e.g. AB1234): the two letters are replaced by their position in LETRAS_PPU.
 *   2 digits (new car plates, e.g. BCDF12) and 3 digits (motorbikes): each letter is replaced by a
 *   digit from POSICIONES / VALOR_POSICION.
 * The quirks of the ASP are kept on purpose (unknown letters add nothing, the old format stops at
 * the first non-digit) so both systems show the same check digit.
 */

const POSICIONES = ' BCDFGHJKLPRSTVWXYZ';
// Indexed by the 1-based position in POSICIONES (0 = not found), as arrPos in the ASP.
const VALOR_POSICION = [
  '',
  '',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '0',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
];
const LETRA_NO_ENCONTRADA = LETRAS_PPU.length + 1;

const esDigito = (c: string) => c >= '0' && c <= '9';

function valorLetra(letra: string): string {
  const posicion = letra === '' ? 1 : POSICIONES.indexOf(letra) + 1;
  return VALOR_POSICION[posicion] ?? '';
}

/** Mod 11 with weights 2..7 from the right. `cortarEnNoDigito` mirrors the old-plate loop. */
function modulo11(cifras: string, cortarEnNoDigito: boolean): string {
  let suma = 0;
  let peso = 2;
  for (let i = cifras.length - 1; i >= 0; i--) {
    const c = cifras.charAt(i);
    if (!esDigito(c)) {
      if (cortarEnNoDigito) break;
    } else {
      suma += Number(c) * peso;
    }
    peso = peso === 7 ? 2 : peso + 1;
  }
  const resultado = 11 - (suma % 11);
  if (resultado === 11) return '0';
  if (resultado === 10) return 'K';
  return String(resultado);
}

/** Check digit of a PPU, or '' when the ASP would not compute one. */
export function digitoVerificadorPpu(ppu: string): string {
  if (ppu.length < 5 || /^\s*[+-]?\d+(\.\d+)?\s*$/.test(ppu)) return '';
  const placa = ppu.toUpperCase();
  const digitos = placa.replace(/[^0-9]/g, '').length;

  if (digitos === 4) {
    const indice = LETRAS_PPU.indexOf(placa.slice(0, 2));
    const posicion = indice === -1 ? LETRA_NO_ENCONTRADA : indice + 1;
    return modulo11(String(posicion).padStart(3, '0').slice(-3) + placa.slice(2, 6), true);
  }
  if (digitos === 2) {
    const letras = placa
      .slice(0, 4)
      .padEnd(4, ' ')
      .replace(/[\s\S]/g, valorLetra);
    return modulo11(letras + placa.trim().slice(-2), false);
  }
  if (digitos === 3) {
    const letras = placa
      .slice(0, 3)
      .padEnd(3, ' ')
      .replace(/[\s\S]/g, valorLetra);
    return modulo11(letras + placa.slice(-3), false);
  }
  return '';
}

/** PPU as the ASP shows it (prnPPUDV): "BCDF12-9". Without check digit, the PPU alone. */
export function ppuConDigito(ppu: string | null | undefined): string {
  if (!ppu) return '';
  const dv = digitoVerificadorPpu(ppu);
  return dv ? `${ppu}-${dv}` : ppu;
}
