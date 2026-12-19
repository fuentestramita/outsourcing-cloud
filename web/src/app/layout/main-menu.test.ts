import { describe, expect, it } from 'vitest';
import { mainMenu, menuVisible, opcionActual, type MenuGrupo } from './main-menu';

const grupos: MenuGrupo[] = [
  {
    label: 'CONSULTAS',
    items: [
      { label: 'Propuestas de Servicios', path: '/propuestas', permiso: 'propuestas.ver' },
      { label: 'Procedimientos' },
    ],
  },
  {
    label: 'REPORTES',
    items: [{ label: 'Reporte Valija', path: '/x', permiso: 'reporteValija.ver' }],
  },
];

describe('menuVisible', () => {
  it('shows an option when the user has its permission, and pending options to everybody', () => {
    expect(menuVisible(grupos, ['propuestas.ver'])).toEqual([grupos[0]]);
    expect(menuVisible(grupos, [])).toEqual([
      { label: 'CONSULTAS', items: [{ label: 'Procedimientos' }] },
    ]);
  });
});

describe('opcionActual', () => {
  it('marks the option of the page, also on its child pages', () => {
    expect(opcionActual(mainMenu, '/')).toBe('/');
    expect(opcionActual(mainMenu, '/contratos/7')).toBe('/contratos');
    expect(opcionActual(mainMenu, '/reporte-entregas')).toBe('/reporte-entregas');
    expect(opcionActual(mainMenu, '/otra')).toBeUndefined();
  });
});

describe('mainMenu', () => {
  it('has each migrated screen once', () => {
    const paths = mainMenu.flatMap((g) => g.items).flatMap((i) => (i.path ? [i.path] : []));
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toHaveLength(37);
  });
});
