import { describe, expect, it } from 'vitest';
import { deMiles, formatearMiles, formatoNumero } from './numero';

describe('numero', () => {
  it('formats with the Chilean separators', () => {
    expect(formatoNumero(1_234_567)).toBe('1.234.567');
    expect(formatoNumero(1_234_567.4)).toBe('1.234.567');
    expect(formatoNumero(3100.256, 2)).toBe('3.100,26');
  });

  it('masks whole amounts while typing', () => {
    expect(formatearMiles('1234567')).toBe('1.234.567');
    expect(formatearMiles('1.234a5')).toBe('12.345');
    expect(formatearMiles('007')).toBe('7');
    expect(formatearMiles('1234567890123')).toBe('123.456.789');
    expect(formatearMiles('')).toBe('');
  });

  it('reads a masked amount', () => {
    expect(deMiles('1.234.567')).toBe(1_234_567);
    expect(deMiles('')).toBe(0);
  });
});
