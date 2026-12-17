/**
 * Code 39 barcode, the symbology of the IDAutomationHC39M font the ASP used for the dispatch
 * code. Each character is 9 elements (bar, space, bar, …, bar), 3 of them wide.
 */
const PATRONES: Readonly<Record<string, string>> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

/** Characters Code 39 can encode (the asterisk is only the start and stop mark). */
export const esCode39 = (texto: string) =>
  texto.length > 0 && Array.from(texto).every((c) => c !== '*' && c in PATRONES);

export interface Barra {
  x: number;
  ancho: number;
}

/** Width of a wide element, in narrow units (the usual 3:1 ratio). */
const ANCHO = 3;

/**
 * Bars of `texto` between the start and stop asterisks, in narrow units, with a narrow gap
 * between characters. Returns null when the text has characters Code 39 cannot encode.
 */
export function barrasCode39(texto: string): { barras: Barra[]; largo: number } | null {
  if (!esCode39(texto)) return null;
  const barras: Barra[] = [];
  let x = 0;
  for (const caracter of `*${texto}*`) {
    const patron = PATRONES[caracter] ?? '';
    Array.from(patron).forEach((elemento, i) => {
      const ancho = elemento === 'w' ? ANCHO : 1;
      if (i % 2 === 0) barras.push({ x, ancho });
      x += ancho;
    });
    x += 1;
  }
  return { barras, largo: x - 1 };
}

/** Patterns, exposed for the tests. */
export const PATRONES_CODE39 = PATRONES;
