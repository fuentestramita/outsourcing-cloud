import { describe, expect, it } from 'vitest';
import { claveFecha, esFechaValida, formatearFecha } from './fecha';

describe('fecha', () => {
  it('validates real dd/mm/aaaa dates', () => {
    expect(esFechaValida('29/02/2024')).toBe(true);
    expect(esFechaValida('29/02/2025')).toBe(false);
    expect(esFechaValida('31/04/2025')).toBe(false);
    expect(esFechaValida('1/3/2025')).toBe(false);
    expect(esFechaValida('2025-03-01')).toBe(false);
  });

  it('masks while typing', () => {
    expect(formatearFecha('0')).toBe('0');
    expect(formatearFecha('0103')).toBe('01/03');
    expect(formatearFecha('01032025')).toBe('01/03/2025');
    expect(formatearFecha('01/03/2025999')).toBe('01/03/2025');
    expect(formatearFecha('ab01')).toBe('01');
  });

  it('compares dates by key', () => {
    expect(claveFecha('31/12/2024') < claveFecha('01/01/2025')).toBe(true);
  });
});
