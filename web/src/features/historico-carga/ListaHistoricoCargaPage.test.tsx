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
  permisos: ['clientes.seleccionar', 'historicoCarga.ver'],
};

const pagina = {
  items: [
    {
      id: 501,
      producto: 'T',
      productoNombre: 'Transferencia',
      fechaCarga: '14/03/2025 10:15:00',
      ppu: 'BCDF12-9',
      nroOperacion: '7788',
      nroFactura: '68947',
      correlativoCarga: 2,
      entrega: { ppu: 'BCDF12', numero: '315 / 2025', fecha: '20/03/2025' },
    },
    {
      id: 502,
      producto: 'P',
      productoNombre: 'Primera Inscripción',
      fechaCarga: '13/03/2025 09:00:00',
      ppu: '',
      nroOperacion: '7790',
      nroFactura: '',
      correlativoCarga: null,
      entrega: null,
    },
  ],
  total: 120,
  page: 1,
  pageSize: 50,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/historico-carga': () => ({ status: 200, body: pagina }),
  });
}

const llamadas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/historico-carga').map((c) => c.search);

describe('ListaHistoricoCargaPage', () => {
  it('shows the loads with their delivery and a single toolbar', async () => {
    const { calls } = api();
    renderApp('/historico-carga');

    expect(await screen.findByText('14/03/2025 10:15:00')).toBeInTheDocument();
    expect(screen.getByText('BCDF12-9')).toBeInTheDocument();
    expect(screen.getByText('315 / 2025')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nro.Entrega' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader', { name: 'PPU' })).toHaveLength(2);
    expect(screen.getByText('Mostrando 1–50 de 120')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    const primera = new URLSearchParams(llamadas(calls)[0]);
    expect(primera.get('ano')).toBe(String(new Date().getFullYear()));
  });

  it('masks the dates and sends the filters', async () => {
    const { calls } = api();
    const router = renderApp('/historico-carga');
    await screen.findByText('14/03/2025 10:15:00');

    await userEvent.type(screen.getByLabelText('Fecha carga desde'), '01032025');
    expect(screen.getByLabelText('Fecha carga desde')).toHaveValue('01/03/2025');
    await userEvent.type(screen.getByLabelText('N° factura'), '68947');
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe('?nroFactura=68947&desde=01%2F03%2F2025');
      const ultima = new URLSearchParams(llamadas(calls).at(-1));
      expect(ultima.get('desde')).toBe('01/03/2025');
      expect(ultima.get('nroFactura')).toBe('68947');
    });
  });

  it('shows date errors under the field and does not search', async () => {
    const { calls } = api();
    renderApp('/historico-carga');
    await screen.findByText('14/03/2025 10:15:00');
    const antes = llamadas(calls).length;

    await userEvent.type(screen.getByLabelText('Fecha carga desde'), '31022025');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByLabelText('Fecha carga desde')).toHaveAccessibleDescription(
      'Fecha no válida (dd/mm/aaaa)',
    );
    expect(llamadas(calls)).toHaveLength(antes);
  });
});

describe('consulta del histórico en la URL', () => {
  const hoy = new Date(2025, 5, 1);

  it('uses the current year and ignores invalid values', () => {
    const consulta = leerConsulta(
      new URLSearchParams('ano=1990&correlativo=9&desde=31/02/2025&hasta=01/03/2025&ppu=ab-1'),
      hoy,
    );
    expect(consulta).toEqual({ ano: 2025, page: 1, pageSize: 50 });
    expect(escribirConsulta(consulta, hoy)).toEqual({});
  });

  it('keeps an end date only with a start date', () => {
    const consulta = leerConsulta(new URLSearchParams('hasta=01/03/2025&ano=2024'), hoy);
    expect(consulta).toEqual({ ano: 2024, page: 1, pageSize: 50 });
  });
});
