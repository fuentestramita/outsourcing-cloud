import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { escribirConsulta, leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'reporteGestion.ver'],
};

const c = (n: number) => ({
  solicitadas: n,
  entregadas: n,
  aceptadas: 0,
  ingresadas: 0,
  rechazadas: 0,
  reparos: 0,
});

const reporte = {
  secciones: [
    { producto: 'P', meses: [{ mes: 3, conteos: c(1200) }], total: c(1200) },
    {
      producto: 'T',
      meses: [{ mes: 4, conteos: c(7), detalle: { aBanco: c(2), aCliente: c(5) } }],
      total: c(7),
    },
  ],
};

function api(body: unknown = reporte) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/reporte-gestion': () => ({ status: 200, body }),
  });
}

const consultas = (calls: { key: string; search: string }[]) =>
  calls.filter((x) => x.key === 'GET /api/reporte-gestion').map((x) => x.search);

describe('ReporteGestionPage', () => {
  it('shows a table and a chart per product with the ASP titles', async () => {
    const { calls } = api();
    renderApp('/reporte-gestion');

    const primera = await screen.findByRole('region', { name: 'Primera Inscripción' });
    expect(
      within(primera).getByRole('columnheader', { name: '1° Inscripción' }),
    ).toBeInTheDocument();
    expect(
      within(primera).getByRole('columnheader', { name: 'Solicitadas Banco' }),
    ).toBeInTheDocument();
    expect(within(primera).getByRole('cell', { name: 'Marzo' })).toBeInTheDocument();
    expect(within(primera).getAllByText('1.200').length).toBeGreaterThan(1);
    expect(within(primera).getByText('Primera Inscripción: total del período')).toBeInTheDocument();

    const transf = screen.getByRole('region', { name: 'Transferencia' });
    expect(
      within(transf).getByRole('columnheader', { name: 'Transferencias' }),
    ).toBeInTheDocument();
    expect(within(transf).getByText('A Banco')).toBeInTheDocument();
    expect(within(transf).getByText('A Cliente')).toBeInTheDocument();
    expect(within(transf).getByText('Total')).toBeInTheDocument();

    const primeraConsulta = new URLSearchParams(consultas(calls)[0]);
    expect(primeraConsulta.get('producto')).toBe('todos');
    expect(primeraConsulta.get('ano')).toBe(String(new Date().getFullYear()));
    expect(primeraConsulta.get('mes')).toBe('todos');
    expect(calls.some((x) => x.key === 'POST /api/digitacion')).toBe(true);
  });

  it('says so when there is nothing to show', async () => {
    api({ secciones: [] });
    renderApp('/reporte-gestion?ano=todos');

    expect(await screen.findByText(/No hay solicitudes/)).toBeInTheDocument();
  });

  it('keeps the filters in the URL', async () => {
    api();
    const router = renderApp('/reporte-gestion?producto=A&mes=6');

    await screen.findByRole('region', { name: 'Primera Inscripción' });
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => {
      expect(router.state.location.search).toBe('?producto=A&mes=6');
    });
  });
});

describe('consulta-url', () => {
  const hoy = new Date(2026, 5, 1);

  it('ignores invalid values and leaves the defaults out of the URL', () => {
    const consulta = leerConsulta(new URLSearchParams('producto=R&ano=1990&mes=13'), hoy);
    expect(consulta).toEqual({ producto: 'todos', ano: 2026, mes: 'todos' });
    expect(escribirConsulta({ producto: 'M', ano: 'todos', mes: 2 }, hoy)).toEqual({
      producto: 'M',
      ano: 'todos',
      mes: '2',
    });
  });
});
