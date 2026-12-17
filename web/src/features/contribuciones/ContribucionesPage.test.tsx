import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { leerConsulta } from './consulta-url';
import { CAMPOS, urlTesoreria } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  permisos: ['clientes.seleccionar', 'contribuciones.ver', 'contribuciones.editar'],
};

const vacios = Object.fromEntries(CAMPOS.map((c) => [c.clave, '']));

const item = (id: number, revisado = '') => ({
  id,
  revisado,
  region: '13',
  comuna: 'COMUNA UNO',
  comunaId: '15108',
  cuota: '2',
  rol: '123',
  subRol: String(id),
  campos: { ...vacios, cod91APagar: '1500', cod02014: 'guardado' },
});

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/contribuciones': () => ({
      status: 200,
      body: { items: [item(10, 'R'), item(11)], total: 2, page: 1, pageSize: 50 },
    }),
    'PUT /api/contribuciones': () => ({ status: 200, body: { guardadas: 1 } }),
  });
}

const TITULOS = [
  '#',
  'ID',
  'Revisado',
  'Region',
  'Comuna',
  'Comuna ID',
  'Cuota',
  'Rol',
  'Sub Rol',
  'AP Cod91',
  'AP Cod304',
  'AP Cod154',
  'AP Cod200',
  'AP Cod94',
  'sindatos',
  'Cod91',
  'Cod304',
  'Cod154',
  'Cod200',
  'Cod94',
  'Observaciones',
];

describe('ContribucionesPage', () => {
  it('shows the ASP columns and saves only the changed rows', async () => {
    const { calls } = api();
    renderApp('/contribuciones?ano=2014&tipo=anual');

    expect(await screen.findByRole('textbox', { name: 'AP Cod91, ID 10' })).toHaveValue('1500');
    for (const titulo of [...TITULOS, 'Cod02014', 'Cod92011']) {
      expect(screen.getAllByRole('columnheader', { name: titulo }).length).toBeGreaterThan(0);
    }
    expect(calls.find((c) => c.key === 'GET /api/contribuciones')?.search).toContain('ano=2014');

    await userEvent.type(screen.getByRole('textbox', { name: 'Cod94, ID 11' }), '77');
    await userEvent.click(screen.getByRole('button', { name: /Grabar/ }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'PUT /api/contribuciones')).toBe(true);
    });
    expect(calls.find((c) => c.key === 'PUT /api/contribuciones')?.body).toEqual({
      filas: [{ id: 11, ...vacios, cod91APagar: '1500', cod02014: 'guardado', cod94: '77' }],
    });
  });

  it('hides the Cod0201x and Cod9201x columns in 2016 but keeps their values', async () => {
    const { calls } = api();
    renderApp('/contribuciones?ano=2016');

    await screen.findByRole('textbox', { name: 'AP Cod91, ID 10' });
    expect(screen.queryByRole('columnheader', { name: 'Cod02014' })).not.toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Observaciones, ID 10' }), 'ok');
    await userEvent.click(screen.getByRole('button', { name: /Grabar/ }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'PUT /api/contribuciones')).toBe(true);
    });
    expect(calls.find((c) => c.key === 'PUT /api/contribuciones')?.body).toEqual({
      filas: [
        { id: 10, ...vacios, cod91APagar: '1500', cod02014: 'guardado', observaciones: 'ok' },
      ],
    });
  });

  it('does not call the API when nothing changed', async () => {
    const { calls } = api();
    renderApp('/contribuciones');

    await screen.findByRole('textbox', { name: 'AP Cod91, ID 10' });
    await userEvent.click(screen.getByRole('button', { name: /Grabar/ }));

    expect((await screen.findAllByText('No hay cambios para grabar')).length).toBeGreaterThan(0);
    expect(calls.some((c) => c.key === 'PUT /api/contribuciones')).toBe(false);
  });
});

describe('contribuciones helpers', () => {
  it('reads the query from the URL with the ASP defaults', () => {
    const hoy = new Date(2026, 11, 16);
    expect(leerConsulta(new URLSearchParams(''), hoy)).toEqual({
      ano: 2026,
      tipo: 'cuota',
      page: 1,
      pageSize: 50,
    });
    expect(leerConsulta(new URLSearchParams('ano=2012&tipo=x&pageSize=7'), hoy)).toEqual({
      ano: 2026,
      tipo: 'cuota',
      page: 1,
      pageSize: 50,
    });
  });

  it('builds the Tesorería link with the ASP parameters', () => {
    const url = new URL(
      urlTesoreria({ rol: '123', subRol: '45', region: '13', comunaId: '15108' }),
    );
    expect(url.searchParams.get('rolAnterior')).toBe('123');
    expect(url.searchParams.get('subRolAnterior')).toBe('45');
    expect(url.searchParams.get('regionAnterior')).toBe('13');
    expect(url.searchParams.get('comunaAnterior')).toBe('15108');
  });
});
