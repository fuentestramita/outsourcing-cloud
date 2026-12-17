import { describe, expect, it } from 'vitest';
import {
  archivoRegistro,
  codificarAnsi,
  lineaRegistro,
  rellenoDerecha,
  rellenoIzquierda,
  type RegistroRow,
} from './linea.js';

const fila: RegistroRow = {
  PPU: 'bcdf12',
  RutPropietarioActual: '1234567-8',
  TituloMeraTenenciaID: 1,
  CalidadMeraTenenciaID: 3,
  RutMeroTenedor: '9876543-2',
  RutSolicitante: null,
  TelefonoSolicitante: '22334455',
  TipoDocumentoID: 2,
  NaturalezaDocumentoID: 1,
  NroDocumento: 4567,
  FechaDocumento: '20160315',
  LugarDocumento: 'Santiago',
  AutorizanteDocumento: 'Notaría de nombre bastante largo',
  Tribunal: null,
  AnoCausa: null,
};

describe('strSpacePre / strSpacePost', () => {
  it('pads on the left and cuts a longer value on the left, as strSpacePre', () => {
    expect(rellenoIzquierda(7, '0', 2)).toBe('07');
    expect(rellenoIzquierda(null, '0', 4)).toBe('0000');
    expect(rellenoIzquierda('1234567890', '0', 9)).toBe('234567890');
  });

  it('pads on the right and never cuts, as strSpacePost', () => {
    expect(rellenoDerecha('AB', ' ', 4)).toBe('AB  ');
    expect(rellenoDerecha('ABCDEFGH', ' ', 6)).toBe('ABCDEFGH');
  });
});

describe('lineaRegistro', () => {
  it('builds the fixed-width line of ArchivoRegistro.asp', () => {
    const linea = lineaRegistro(fila);
    expect(linea).toBe(
      'BCDF12' +
        '012345678' +
        '01' +
        '03' +
        '098765432' +
        '000000000' +
        '22334455' +
        '2' +
        '1' +
        '4567         ' +
        '20160315' +
        'SANTIAGO                  ' +
        'NOTARÍA DE NOMBRE BASTAN' +
        ' '.repeat(25) +
        '0000',
    );
    expect(linea).toHaveLength(6 + 9 + 2 + 2 + 9 + 9 + 8 + 1 + 1 + 13 + 8 + 26 + 24 + 25 + 4);
  });

  it('ends every line with CRLF', () => {
    expect(archivoRegistro([fila, fila]).split('\r\n')).toHaveLength(3);
    expect(archivoRegistro([])).toBe('');
  });
});

describe('codificarAnsi', () => {
  it('keeps Latin-1 characters in one byte and turns the rest into "?"', () => {
    expect([...codificarAnsi('ÑA€')]).toEqual([0xd1, 0x41, 0x3f]);
  });
});
