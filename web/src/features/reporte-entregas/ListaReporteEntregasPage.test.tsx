import { screen, waitFor } from '@testing-library/react';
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
  permisos: ['clientes.seleccionar', 'reporteEntregas.ver'],
};

const pagina = {
  items: [
    {
      id: 900,
      numero: 1,
      correlativo: '315/2025',
      ppu: 'BCDF12-9',
      fechaRecepcion: '05/03/2025',
      fechaEntrega: '20/03/2025',
      nroFactura: '68947',
      nroOperacion: '7788',
    },
  ],
  total: 1,
  page: 1,
  pageSize: 50,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/reporte-entregas': () => ({ status: 200, body: pagina }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/reporte-entregas').map((c) => c.search);

describe('ListaReporteEntregasPage', () => {
  it('does not search until a delivery number or a date is given, as the ASP', async () => {
    const { calls } = api();
    renderApp('/reporte-entregas');

    expect(await screen.findByText(/Ingrese Nro.Entrega, Fecha Entrega/)).toBeInTheDocument();
    await userEvent.keyboard('{F3}');
    expect(
      await screen.findByText('Ingrese Nro.Entrega, Fecha Entrega o Fecha Recepción Banco'),
    ).toBeInTheDocument();
    expect(busquedas(calls)).toHaveLength(0);
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('sends the filters to the API, keeps them in the URL and shows the ASP columns', async () => {
    const { calls } = api();
    const router = renderApp('/reporte-entregas');

    await userEvent.type(await screen.findByLabelText('Nro.Entrega'), '315');
    await userEvent.type(screen.getByLabelText('Fecha Entrega'), '20032025');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => {
      expect(router.state.location.search).toBe('?nroEntrega=315&fechaEntrega=20%2F03%2F2025');
    });
    expect(await screen.findByText('BCDF12-9')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Correlativo/Ano' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Fecha Entrega' })).toBeInTheDocument();
    const ultima = new URLSearchParams(busquedas(calls).at(-1));
    expect(ultima.get('producto')).toBe('P');
    expect(ultima.get('ano')).toBe(String(new Date().getFullYear()));
    expect(ultima.get('nroEntrega')).toBe('315');
  });

  it('hides "Fecha Entrega" for the other products', async () => {
    api();
    renderApp('/reporte-entregas?producto=T&ano=todos&nroEntrega=4');

    expect(await screen.findByText('BCDF12-9')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Fecha Entrega' })).not.toBeInTheDocument();
  });
});

describe('consulta-url', () => {
  const hoy = new Date(2026, 5, 1);

  it('ignores invalid values and leaves the defaults out of the URL', () => {
    const consulta = leerConsulta(
      new URLSearchParams('producto=M&ano=1990&nroEntrega=x&fechaRecepcion=31/02/2025&page=0'),
      hoy,
    );
    expect(consulta).toEqual({ producto: 'P', ano: 2026, page: 1, pageSize: 50 });
    expect(escribirConsulta({ ...consulta, ano: 'todos', nroEntrega: 7 }, hoy)).toEqual({
      ano: 'todos',
      nroEntrega: '7',
    });
  });
});
