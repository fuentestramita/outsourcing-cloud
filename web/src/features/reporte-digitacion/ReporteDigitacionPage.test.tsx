import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { consultaInicial, escribirConsulta, leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

// No active client: the report covers every user.
const sesion = { ...sesionDePrueba, cliente: null, permisos: ['reporteDigitacion.ver'] };

const pagina = {
  items: [
    {
      numero: 1,
      usuario: 'Usuario Uno',
      formulario: 'Maestro',
      tiempo: '01:05',
      inicio: '03/02/2025 09:15:00',
      equipo: 'PC-01',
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
    'GET /api/reporte-digitacion': () => ({ status: 200, body: pagina }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/reporte-digitacion').map((c) => c.search);

describe('ReporteDigitacionPage', () => {
  it('lists the current month with the ASP columns, without an active client', async () => {
    const { calls } = api();
    renderApp('/reporte-digitacion');

    expect(await screen.findByText('Usuario Uno')).toBeInTheDocument();
    for (const titulo of ['#', 'Usuario', 'Formulario', 'Tiempo', 'Fecha Hora Inicio', 'Equipo']) {
      expect(screen.getByRole('columnheader', { name: titulo })).toBeInTheDocument();
    }
    const primera = new URLSearchParams(busquedas(calls)[0]);
    expect(primera.get('fechaInicio')).toBe(consultaInicial().fechaInicio);
    expect(primera.get('fechaFin')).toBe(consultaInicial().fechaFin);
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('sends the dates and keeps them in the URL', async () => {
    api();
    const router = renderApp('/reporte-digitacion');

    const inicio = await screen.findByRole('textbox', { name: /^Fecha Inicio/ });
    await userEvent.clear(inicio);
    await userEvent.type(inicio, '01022025');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => {
      expect(router.state.location.search).toBe('?fechaInicio=01%2F02%2F2025');
    });
  });
});

describe('consulta-url', () => {
  const hoy = new Date(2024, 1, 10);

  it('defaults to the whole month and leaves the defaults out of the URL', () => {
    const consulta = leerConsulta(new URLSearchParams('fechaInicio=31/02/2024&page=0'), hoy);
    expect(consulta).toEqual({
      fechaInicio: '01/02/2024',
      fechaFin: '29/02/2024',
      page: 1,
      pageSize: 50,
    });
    expect(escribirConsulta({ ...consulta, page: 3 }, hoy)).toEqual({ page: '3' });
  });
});
