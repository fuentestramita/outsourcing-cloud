import { describe, expect, it } from 'vitest';
import { esRutValido, formatearRut, limpiarRut } from './rut';

describe('rut', () => {
  it.each(['8.956.722-K', '8956722-k', '8956722K', '11.111.111-1', '76.086.428-5'])(
    'accepts %s',
    (rut) => {
      expect(esRutValido(rut)).toBe(true);
    },
  );

  it.each(['8.956.722-1', '', 'K', '123', '0.956.722-K', "1' OR 1=1 --", '123.456.789-0'])(
    'rejects %s',
    (rut) => {
      expect(esRutValido(rut)).toBe(false);
    },
  );

  it('formats with dots, dash and upper case K', () => {
    expect(formatearRut('8956722k')).toBe('8.956.722-K');
    expect(formatearRut(' 11.111.111-1 ')).toBe('11.111.111-1');
  });

  it('cleans to digits and check digit', () => {
    expect(limpiarRut('8.956.722-k')).toBe('8956722K');
  });
});

describe('formatearRut while typing', () => {
  it.each([
    ['1', '1'],
    ['12', '1-2'],
    ['8956722', '895.672-2'],
    ['8956722k', '8.956.722-K'],
    ['8.956.722-kx', '8.956.722-K'],
  ])('%s → %s', (typed, shown) => {
    expect(formatearRut(typed)).toBe(shown);
  });
});
