import { describe, expect, it } from 'vitest';
import { barrasCode39, esCode39, PATRONES_CODE39 } from './code39';

describe('Code 39', () => {
  it('has 44 distinct patterns of 9 elements with 3 wide ones', () => {
    const patrones = Object.values(PATRONES_CODE39);
    expect(patrones).toHaveLength(44);
    expect(new Set(patrones).size).toBe(44);
    for (const [caracter, patron] of Object.entries(PATRONES_CODE39)) {
      expect(patron).toMatch(/^[nw]{9}$/);
      expect(Array.from(patron).filter((e) => e === 'w')).toHaveLength(3);
      // Wide spaces (odd positions): one, except $ / + % that have three.
      const espaciosAnchos = Array.from(patron).filter((e, i) => i % 2 === 1 && e === 'w').length;
      expect(espaciosAnchos).toBe('$/+%'.includes(caracter) ? 3 : 1);
    }
  });

  it('encodes a known reference: "*" is bar, wide space, bar, space, wide bar…', () => {
    expect(PATRONES_CODE39['*']).toBe('nwnnwnwnn');
    expect(PATRONES_CODE39['0']).toBe('nnnwwnwnn');
    expect(PATRONES_CODE39.A).toBe('wnnnnwnnw');
  });

  it('draws start, text and stop, 5 bars per character, 16 units each plus the gap', () => {
    const resultado = barrasCode39('A1');
    expect(resultado?.barras).toHaveLength(20);
    // 4 characters (*A1*) of 6 narrow + 3 wide (3 units) = 15 units, plus 3 gaps.
    expect(resultado?.largo).toBe(4 * 15 + 3);
    expect(resultado?.barras[0]).toEqual({ x: 0, ancho: 1 });
  });

  it('rejects characters Code 39 cannot encode', () => {
    expect(esCode39('C1TRAM0001')).toBe(true);
    expect(esCode39('abc')).toBe(false);
    expect(esCode39('A*B')).toBe(false);
    expect(esCode39('')).toBe(false);
    expect(barrasCode39('ñ')).toBeNull();
  });
});
