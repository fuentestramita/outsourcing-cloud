import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AppLayout', () => {
  it('shows the brand, the user, the main menu, the page and the status bar', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
    });
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByText('tramita')).toBeInTheDocument();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'sin seleccionar' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menú principal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
  });

  // The options inside each group are covered by main-menu.test.ts: jsdom has no layout, so the
  // horizontal menu moves the groups to its overflow and their popups cannot be opened here.
  it('shows the menu groups', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({
        status: 200,
        // A group with no visible option is hidden: one permission per group.
        body: {
          ...sesionDePrueba,
          permisos: [
            'propuestas.ver',
            'documentos.ver',
            'entregas.ver',
            'reporteEntregas.ver',
            'cargaBanco.cargar',
          ],
        },
      }),
      'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
    });
    renderApp('/');

    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    for (const grupo of ['CONSULTAS', 'INTERFACES', 'ENTREGAS', 'REPORTES', 'PROCESOS']) {
      expect(within(nav).getAllByText(grupo).length).toBeGreaterThan(0);
    }
  });

  it('shows the active client', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({
        status: 200,
        body: { ...sesionDePrueba, cliente: { id: 2, nombre: 'Banco Zeta' } },
      }),
      'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
    });
    renderApp('/');
    expect(await screen.findByText('Banco Zeta')).toBeInTheDocument();
  });

  it('logs out and returns to the login screen', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
      'POST /api/auth/logout': () => ({ status: 204 }),
    });
    const router = renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: /Salir/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Ingreso' })).toBeInTheDocument();
    expect(calls.some((call) => call.key === 'POST /api/auth/logout')).toBe(true);
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows a not found page for unknown routes', async () => {
    fakeApi({ 'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }) });
    renderApp('/no-existe');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeInTheDocument();
  });
});

describe('RequireAuth', () => {
  it('sends a visitor without a session to the login screen', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({
        status: 401,
        body: { error: { code: 'UNAUTHORIZED', message: 'x' } },
      }),
    });
    const router = renderApp('/no-existe?x=1');

    expect(await screen.findByRole('heading', { level: 1, name: 'Ingreso' })).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ desde: '/no-existe?x=1' });
  });

  it('ends the session when another call answers 401 and explains why', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({
        status: 401,
        body: { error: { code: 'OUTSIDE_SCHEDULE', message: 'Fuera de horario' } },
      }),
    });
    renderApp('/');

    expect(
      await screen.findByText('Su sesión se cerró porque está fuera de su horario de trabajo.'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Ingreso' })).toBeInTheDocument();
    });
  });
});
