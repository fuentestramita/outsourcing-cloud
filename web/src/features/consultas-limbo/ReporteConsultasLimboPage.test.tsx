import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { consultaInicial, leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'consultasLimbo.ver'],
};

const mes = consultaInicial();

const pagina = {
  items: [
    {
      cliente: 'Banco Zeta',
      usuario: 'usuario.limbo',
      fecha: '05/03/2025 17:45:10',
      resultados: 1200,
    },
  ],
  total: 1,
  page: 1,
  pageSize: 50,
  desde: mes.desde,
  hasta: mes.hasta,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/consultas-limbo': () => ({ status: 200, body: pagina }),
  });
}

const llamadas = (calls: { key: string; search: string }[]) =>
  calls
    .filter((c) => c.key === 'GET /api/consultas-limbo')
    .map((c) => new URLSearchParams(c.search));

describe('ReporteConsultasLimboPage', () => {
  it('shows the current month with the number of records', async () => {
    const { calls } = api();
    renderApp('/consultas-limbo');

    expect(await screen.findByText('05/03/2025 17:45:10')).toBeInTheDocument();
    expect(screen.getByText('1.200')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–1 de 1')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Fecha desde/ })).toHaveValue(mes.desde);
    expect(screen.getByRole('textbox', { name: /Fecha hasta/ })).toHaveValue(mes.hasta);
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(llamadas(calls)[0]?.get('desde')).toBe(mes.desde);
  });

  it('sends the dates and rejects an inverted range', async () => {
    const { calls } = api();
    const router = renderApp('/consultas-limbo');
    await screen.findByText('05/03/2025 17:45:10');
    const desde = screen.getByRole('textbox', { name: /Fecha desde/ });
    const hasta = screen.getByRole('textbox', { name: /Fecha hasta/ });

    await userEvent.clear(desde);
    await userEvent.type(desde, '01012025');
    await userEvent.clear(hasta);
    await userEvent.type(hasta, '31122024');
    await userEvent.keyboard('{F3}');
    await waitFor(() => {
      expect(hasta).toHaveAccessibleDescription('Debe ser igual o posterior a la fecha inicial');
    });
    const antes = llamadas(calls).length;

    await userEvent.clear(hasta);
    await userEvent.type(hasta, '31032025');
    await userEvent.keyboard('{F3}');
    await waitFor(() => {
      expect(router.state.location.search).toBe('?desde=01%2F01%2F2025&hasta=31%2F03%2F2025');
    });
    await waitFor(() => {
      expect(llamadas(calls)).toHaveLength(antes + 1);
    });
    expect(llamadas(calls).at(-1)?.get('hasta')).toBe('31/03/2025');
  });
});

describe('consulta del reporte Limbo en la URL', () => {
  const hoy = new Date(2024, 1, 10);

  it('uses the current month and ignores invalid or inverted dates', () => {
    expect(consultaInicial(hoy)).toMatchObject({ desde: '01/02/2024', hasta: '29/02/2024' });
    expect(leerConsulta(new URLSearchParams('desde=31/02/2024'), hoy)).toMatchObject({
      desde: '01/02/2024',
    });
    expect(
      leerConsulta(new URLSearchParams('desde=10/03/2024&hasta=01/03/2024'), hoy),
    ).toMatchObject({ desde: '01/02/2024', hasta: '29/02/2024' });
  });
});
