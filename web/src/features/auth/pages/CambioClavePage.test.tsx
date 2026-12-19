import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../../test/fake-api';
import { renderApp } from '../../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function llenar(actual: string, nueva: string, confirmacion: string) {
  await userEvent.type(await screen.findByLabelText(/^Clave Antigua/), actual);
  await userEvent.type(screen.getByLabelText(/^Clave Nueva/), nueva);
  await userEvent.type(screen.getByLabelText(/^Confirmar Clave/), confirmacion);
  await userEvent.keyboard('{Control>}g{/Control}');
}

const base = {
  'GET /api/auth/me': () => ({ status: 200, body: sesionDePrueba }),
  'GET /api/clientes': () => ({ status: 200, body: { items: [] } }),
};

describe('CambioClavePage', () => {
  it('opens from the top bar, changes the password and goes home', async () => {
    const { calls } = fakeApi({ ...base, 'PUT /api/auth/clave': () => ({ status: 204 }) });
    renderApp('/');
    await userEvent.click(await screen.findByRole('link', { name: 'Cambiar Clave' }));
    await llenar('antigua', 'Nueva-clave-1', 'Nueva-clave-1');

    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'PUT /api/auth/clave')?.body).toEqual({
      claveActual: 'antigua',
      claveNueva: 'Nueva-clave-1',
    });
  });

  it('checks the confirmation and shows the error of the old password under its field', async () => {
    const { calls } = fakeApi({
      ...base,
      'PUT /api/auth/clave': () => ({
        status: 400,
        body: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Datos inválidos',
            details: [{ path: 'body.claveActual', message: 'La clave antigua no coincide' }],
          },
        },
      }),
    });
    renderApp('/cambio-clave');
    await llenar('mala', 'Nueva-clave-1', 'Nueva-clave-2');
    await waitFor(() => {
      expect(screen.getByLabelText(/^Confirmar Clave/)).toHaveAccessibleDescription(
        'La Clave ingresada no es igual a la Clave Confirmada',
      );
    });
    expect(calls.some((c) => c.key === 'PUT /api/auth/clave')).toBe(false);

    await userEvent.type(screen.getByLabelText(/^Confirmar Clave/), '{Backspace}1');
    await userEvent.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(screen.getByLabelText(/^Clave Antigua/)).toHaveAccessibleDescription(
        'La clave antigua no coincide',
      );
    });
  });
});
