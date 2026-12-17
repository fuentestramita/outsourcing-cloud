import { describe, expect, it } from 'vitest';
import { rutaSegura } from './safe-path';

describe('rutaSegura', () => {
  it('keeps paths inside the app', () => {
    expect(rutaSegura('/propuestas/3?producto=T')).toBe('/propuestas/3?producto=T');
  });

  it.each([
    'https://malo.example',
    '//malo.example',
    '/\\malo.example',
    'javascript:alert(1)',
    '/login',
    undefined,
    42,
  ])('falls back to the home page for %s', (value) => {
    expect(rutaSegura(value)).toBe('/');
  });
});
