import { describe, expect, it } from 'vitest';
import { logoDe } from './clientes.service.js';

describe('logoDe', () => {
  it.each([
    ['images/bancos/bitau.jpg', 'bitau.jpg'],
    ['images/bancos/bItau.jpg', 'bitau.jpg'],
    ['http://servidor/outsourcing/images/bancos/bBCI.jpg?v=2', 'bbci.jpg'],
    ['images\\banco_Estado.jpg', 'banco_estado.jpg'],
    ['logoCorpbanca.JPG', 'logocorpbanca.jpg'],
  ])('keeps the file name of %s', (boton, logo) => {
    expect(logoDe(boton)).toBe(logo);
  });

  it.each([null, '', 'images/', 'javascript:alert(1)', 'logo.exe', 'a"onerror=x.jpg'])(
    'drops %s',
    (boton) => {
      expect(logoDe(boton)).toBeNull();
    },
  );
});
