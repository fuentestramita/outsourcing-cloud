import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, noAutorizado, sesionDePrueba } from '../../../test/fake-api';
import { renderApp } from '../../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('LoginPage', () => {
  it('uses visible labels, marks required fields and starts on the user field', async () => {
    fakeApi({ 'GET /api/auth/me': () => noAutorizado });
    renderApp('/login');

    const usuario = await screen.findByLabelText(/^RUT/);
    expect(usuario).toHaveFocus();
    expect(usuario).toHaveAttribute('aria-required', 'true');
    expect(usuario).toHaveAttribute('placeholder', '12.345.678-9');
    expect(screen.getByLabelText(/^Clave/)).toHaveAttribute('type', 'password');
    expect(screen.getByText('Los campos marcados con * son obligatorios.')).toBeInTheDocument();
  });

  it('shows validation errors under the fields', async () => {
    fakeApi({ 'GET /api/auth/me': () => noAutorizado });
    renderApp('/login');

    await userEvent.click(await screen.findByRole('button', { name: 'Ingresar' }));

    const usuario = screen.getByLabelText(/^RUT/);
    expect(usuario).toHaveAttribute('aria-invalid', 'true');
    expect(usuario).toHaveAccessibleDescription('Ingrese su RUT');
    expect(screen.getByLabelText(/^Clave/)).toHaveAccessibleDescription('Ingrese su clave');
  });

  it('rejects an invalid RUT under the field', async () => {
    fakeApi({ 'GET /api/auth/me': () => noAutorizado });
    renderApp('/login');

    await userEvent.type(await screen.findByLabelText(/^RUT/), '11.111.111-2');
    await userEvent.type(screen.getByLabelText(/^Clave/), 'x{Enter}');

    expect(await screen.findByText('RUT inválido')).toBeInTheDocument();
  });

  it('moves to the next field with Enter and submits from the last one', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => noAutorizado,
      'POST /api/auth/login': () => ({ status: 200, body: sesionDePrueba }),
      'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
    });
    const router = renderApp('/login');

    await userEvent.type(await screen.findByLabelText(/^RUT/), '111111111{Enter}');
    expect(screen.getByLabelText(/^RUT/)).toHaveValue('11.111.111-1');
    expect(screen.getByLabelText(/^Clave/)).toHaveFocus();
    await userEvent.type(screen.getByLabelText(/^Clave/), 'secreta{Enter}');

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(calls.find((call) => call.key === 'POST /api/auth/login')?.body).toEqual({
      usuario: '11.111.111-1',
      clave: 'secreta',
    });
  });

  it('shows the generic message of the API on wrong credentials', async () => {
    fakeApi({
      'GET /api/auth/me': () => noAutorizado,
      'POST /api/auth/login': () => ({
        status: 401,
        body: { error: { code: 'INVALID_CREDENTIALS', message: 'Usuario o clave incorrectos' } },
      }),
    });
    const router = renderApp('/login');

    await userEvent.type(await screen.findByLabelText(/^RUT/), '11.111.111-1');
    await userEvent.type(screen.getByLabelText(/^Clave/), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o clave incorrectos');
    expect(router.state.location.pathname).toBe('/login');
  });

  it('returns to the page the user was going to', async () => {
    fakeApi({
      'GET /api/auth/me': () => noAutorizado,
      'POST /api/auth/login': () => ({ status: 200, body: sesionDePrueba }),
    });
    const router = renderApp('/pagina-protegida');

    await userEvent.type(await screen.findByLabelText(/^RUT/), '11.111.111-1');
    await userEvent.type(screen.getByLabelText(/^Clave/), 'buena{Enter}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/pagina-protegida');
  });
});
