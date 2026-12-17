import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../shared/errors.js';
import { excelDePrueba } from './excel-prueba.js';
import { leerHoja } from './hoja.js';

const filas = [
  ['PPU', 'Operación', 'Fecha'],
  ['BCDF12', 12345, new Date(2016, 2, 15)],
  [null, null, null],
  ['  ', 'texto', null],
];

describe('leerHoja', () => {
  it.each(['xlsx', 'biff8'] as const)(
    'reads a %s file: titles apart, dates as dd/mm/aaaa, empty rows skipped',
    (formato) => {
      const hoja = leerHoja(excelDePrueba(filas, { formato }));

      expect(hoja.titulos).toEqual(['PPU', 'Operación', 'Fecha']);
      expect(hoja.filas).toEqual([
        { numero: 2, celdas: ['BCDF12', 12345, '15/03/2016'] },
        // Only spaces is an empty cell, as chkEmpty.
        { numero: 4, celdas: [null, 'texto', null] },
      ]);
    },
  );

  it('prefers the sheet called Hoja1 and otherwise reads the first one', () => {
    expect(leerHoja(excelDePrueba(filas, { hoja: 'Datos' })).filas).toHaveLength(2);
  });

  it('rejects a file that is not Excel', () => {
    expect(() => leerHoja(Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]))).toThrow(ValidationError);
  });
});
