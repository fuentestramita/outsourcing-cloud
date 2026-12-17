import { describe, expect, it } from 'vitest';
import { hasPermission, isKnownPerfil, permissionsFor } from './permissions.js';

describe('permissions', () => {
  it('gives profiles 0 and 3 full access to Propuestas', () => {
    for (const perfil of [0, 3]) {
      expect(hasPermission(perfil, 'propuestas.ver')).toBe(true);
      expect(hasPermission(perfil, 'propuestas.editar')).toBe(true);
      expect(hasPermission(perfil, 'propuestas.eliminar')).toBe(true);
    }
  });

  it('lets profile 4 only read Propuestas', () => {
    expect(hasPermission(4, 'propuestas.ver')).toBe(true);
    expect(hasPermission(4, 'propuestas.editar')).toBe(false);
    expect(hasPermission(4, 'propuestas.eliminar')).toBe(false);
  });

  it('keeps profile 1 out of Propuestas', () => {
    expect(hasPermission(1, 'propuestas.ver')).toBe(false);
  });

  it('lets every known profile choose the active client', () => {
    for (const perfil of [0, 1, 3, 4])
      expect(hasPermission(perfil, 'clientes.seleccionar')).toBe(true);
  });

  it('gives nothing to an unknown profile', () => {
    expect(isKnownPerfil(2)).toBe(false);
    expect(permissionsFor(2)).toEqual([]);
  });
});
