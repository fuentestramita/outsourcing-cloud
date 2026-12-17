import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../../test/fake-api';
import { renderApp } from '../../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const clientes = {
  items: [
    { id: 2, nombre: 'Banco Zeta', logo: 'zeta.jpg' },
    { id: 1, nombre: 'Automotora Alfa', logo: null },
  ],
};

describe('HomePage', () => {
  it('shows the clients in the order of the API, with logo or name', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: clientes }),
    });
    renderApp('/');

    const grupo = await screen.findByRole('group', { name: 'Clientes' });
    const botones = within(grupo).getAllByRole('button');
    expect(botones.map((b) => b.textContent || b.querySelector('img')?.alt)).toEqual([
      'Banco Zeta',
      'Automotora Alfa',
    ]);
    expect(within(grupo).getByRole('img', { name: 'Banco Zeta' })).toHaveAttribute(
      'src',
      '/logos-clientes/zeta.jpg',
    );
  });

  it('selects the active client by pressing its logo and shows it in the top bar', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: clientes }),
      'PUT /api/auth/cliente': () => ({
        status: 200,
        body: { ...sesionDePrueba, cliente: { id: 2, nombre: 'Banco Zeta' } },
      }),
    });
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Banco Zeta' }));

    expect(await within(screen.getByRole('banner')).findByText('Banco Zeta')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Banco Zeta/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(calls.find((call) => call.key === 'PUT /api/auth/cliente')?.body).toEqual({
      clienteId: 2,
    });
    expect(screen.getByRole('status')).toHaveTextContent('Cliente activo: Banco Zeta');
  });

  it('shows the name when the logo cannot be loaded', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: clientes }),
    });
    renderApp('/');

    const logo = await screen.findByRole('img', { name: 'Banco Zeta' });
    logo.dispatchEvent(new Event('error'));

    expect(await screen.findByText('Banco Zeta')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Banco Zeta' })).not.toBeInTheDocument();
  });

  it('hides the selection without permission', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: { ...sesionDePrueba, permisos: [] } }),
    });
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Clientes' })).not.toBeInTheDocument();
  });
});
