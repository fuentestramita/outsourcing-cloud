import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { propuestas, sesionConCliente, sesionSoloLectura } from './propuestas-test-data';

afterEach(() => {
  vi.unstubAllGlobals();
});

function api(sesion: unknown = sesionConCliente) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/propuestas': (_body, search) => {
      const producto = search.get('producto');
      const items = propuestas.filter((p) => !producto || p.producto === producto);
      return { status: 200, body: { items, total: items.length } };
    },
  });
}

describe('PropuestasListPage', () => {
  it('lists the proposals in a real table with links and a total', async () => {
    api();
    renderApp('/propuestas');

    expect(await screen.findByRole('link', { name: 'Transferencia' })).toHaveAttribute(
      'href',
      '/propuestas/3',
    );
    expect(screen.getByRole('columnheader', { name: /Descripción/ })).toBeInTheDocument();
    expect(screen.getByText('2 propuestas')).toBeInTheDocument();
    for (const barra of screen.getAllByRole('toolbar')) {
      expect(within(barra).getByRole('button', { name: /Nuevo/ })).toBeInTheDocument();
      expect(within(barra).getByRole('button', { name: /Buscar \(F3\)/ })).toBeInTheDocument();
    }
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
  });

  it('filters by product in the server and keeps the filter in the URL', async () => {
    const { calls } = api();
    const router = renderApp('/propuestas');

    await userEvent.click(await screen.findByLabelText('Producto', { selector: 'input' }));
    await userEvent.click(await screen.findByTitle('Transferencia'));
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByText('1 propuesta')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?producto=T');
    expect(calls.some((c) => c.key === 'GET /api/propuestas' && c.search === '?producto=T')).toBe(
      true,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(await screen.findByText('2 propuestas')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('searches with F3', async () => {
    const { calls } = api();
    renderApp('/propuestas?producto=P');
    expect(await screen.findByText('1 propuesta')).toBeInTheDocument();

    await userEvent.keyboard('{F3}');
    expect(calls.filter((c) => c.key === 'GET /api/propuestas').length).toBeGreaterThanOrEqual(1);
  });

  it('shows the empty state', async () => {
    api();
    renderApp('/propuestas?producto=C');
    expect(
      await screen.findByText('No hay propuestas para el producto seleccionado.'),
    ).toBeInTheDocument();
  });

  it('asks to choose a client when there is none', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: { ...sesionConCliente, cliente: null } }),
      'GET /api/propuestas': () => ({
        status: 409,
        body: { error: { code: 'CLIENTE_REQUERIDO', message: 'Debe seleccionar un cliente' } },
      }),
    });
    renderApp('/propuestas');
    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('Debe seleccionar un cliente');
    expect(within(aviso).getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');
  });

  it('hides "Nuevo" from a read-only profile', async () => {
    api(sesionSoloLectura);
    renderApp('/propuestas');
    expect(await screen.findByText('2 propuestas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nuevo/ })).not.toBeInTheDocument();
  });
});
