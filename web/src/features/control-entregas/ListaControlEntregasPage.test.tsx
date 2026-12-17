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
  permisos: ['clientes.seleccionar', 'controlEntregas.ver'],
};

const pagina = {
  items: [
    {
      producto: 'P',
      productoNombre: 'Primera Inscripción',
      mes: 3,
      ano: 2025,
      correlativo: 13,
      pdf: 'PE13-2025.pdf',
      enlacePdf: { nombre: 'PE13-2025.pdf', ref: 'ref-13' },
    },
    {
      producto: 'A',
      productoNombre: 'Alzamiento',
      mes: null,
      ano: null,
      correlativo: 2,
      pdf: null,
      enlacePdf: null,
    },
  ],
  total: 120,
  page: 1,
  pageSize: 50,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/control-entregas': () => ({ status: 200, body: pagina }),
  });
}

const llamadas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/control-entregas').map((c) => c.search);

describe('ListaControlEntregasPage', () => {
  it('shows the deliveries with period, total and no create button', async () => {
    api();
    renderApp('/control-entregas');

    expect(
      await screen.findByRole('button', { name: /^Abrir PE13-2025\.pdf/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Marzo').length).toBeGreaterThan(0);
    for (const titulo of ['Tipo Producto', 'Mes', 'Año', 'Correlativo', 'PDF']) {
      expect(
        screen.getByRole('columnheader', { name: new RegExp(`^${titulo}`) }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: /^Abrir PE13-2025\.pdf/ })).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–50 de 120')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    for (const barra of screen.getAllByRole('toolbar')) {
      expect(within(barra).queryByRole('button', { name: /Nuevo/ })).not.toBeInTheDocument();
    }
  });

  it('sends the filters to the API and keeps them in the URL', async () => {
    const { calls } = api();
    const router = renderApp('/control-entregas');
    await screen.findByRole('button', { name: /^Abrir PE13-2025\.pdf/ });

    await userEvent.type(screen.getByLabelText('Correlativo desde'), '10');
    await userEvent.type(screen.getByLabelText('Correlativo hasta'), '20');
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe('?desde=10&hasta=20');
      const ultima = Object.fromEntries(new URLSearchParams(llamadas(calls).at(-1)));
      expect(ultima).toEqual({
        desde: '10',
        hasta: '20',
        orden: 'periodo',
        dir: 'desc',
        page: '1',
        pageSize: '50',
      });
    });
  });

  it('shows the range error under the field and does not search', async () => {
    const { calls } = api();
    renderApp('/control-entregas');
    await screen.findByRole('button', { name: /^Abrir PE13-2025\.pdf/ });
    const antes = llamadas(calls).length;

    await userEvent.type(screen.getByLabelText('Correlativo desde'), '30');
    await userEvent.type(screen.getByLabelText('Correlativo hasta'), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByLabelText('Correlativo hasta')).toHaveAccessibleDescription(
      'Debe ser mayor o igual que el correlativo inicial',
    );
    expect(llamadas(calls)).toHaveLength(antes);
  });

  it('asks the API for the next page', async () => {
    const { calls } = api();
    renderApp('/control-entregas');
    await screen.findByRole('button', { name: /^Abrir PE13-2025\.pdf/ });

    await userEvent.click(within(screen.getByTitle('2')).getByText('2'));
    await waitFor(() => {
      expect(llamadas(calls).some((s) => s.includes('page=2'))).toBe(true);
    });
  });
});

describe('consulta en la URL', () => {
  it('ignores invalid values and leaves defaults out', () => {
    const consulta = leerConsulta(
      new URLSearchParams('producto=X&mes=13&ano=1990&desde=9&hasta=3&orden=otro&pageSize=7'),
    );
    expect(consulta).toEqual({ orden: 'periodo', dir: 'desc', page: 1, pageSize: 50, desde: 9 });
    expect(escribirConsulta(consulta)).toEqual({ desde: '9' });
  });
});
