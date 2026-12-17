import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { propuestas, sesionConCliente, sesionSoloLectura } from './propuestas-test-data';

afterEach(() => {
  vi.unstubAllGlobals();
});

const barraSuperior = () => screen.getByRole('toolbar', { name: 'Acciones de la pantalla' });
const barraInferior = () => screen.getByRole('toolbar', { name: 'Acciones (final)' });

const lista = () => ({ status: 200, body: { items: propuestas, total: propuestas.length } });

describe('PropuestaFormPage', () => {
  it('shows validation errors under the fields and in the status bar', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
    });
    renderApp('/propuestas/nueva');

    await screen.findByLabelText(/^Descripción/);
    await userEvent.click(within(barraInferior()).getByRole('button', { name: /Guardar/ }));

    expect(await screen.findByLabelText(/^Producto/)).toHaveAccessibleDescription(
      'Seleccione un producto',
    );
    expect(screen.getByLabelText(/^Descripción/)).toHaveAccessibleDescription(
      'Ingrese la descripción',
    );
    expect(screen.getByRole('status')).toHaveTextContent('2 errores de validación');
    expect(calls.some((c) => c.key === 'POST /api/propuestas')).toBe(false);
  });

  it('creates a proposal and returns to the list', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'POST /api/propuestas': () => ({
        status: 201,
        body: {
          id: 9,
          producto: 'A',
          productoNombre: 'Alzamiento',
          descripcion: 'Nueva',
          pdf: 'A2_PROPUESTAS_Nueva',
        },
      }),
      'GET /api/propuestas': lista,
    });
    const router = renderApp('/propuestas/nueva');

    await userEvent.click(await screen.findByLabelText(/^Producto/));
    await userEvent.click(await screen.findByTitle('Alzamiento'));
    await userEvent.type(screen.getByLabelText(/^Descripción/), 'Nueva');
    await userEvent.keyboard('{Control>}g{/Control}');

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/propuestas');
    });
    expect(calls.find((c) => c.key === 'POST /api/propuestas')?.body).toEqual({
      producto: 'A',
      descripcion: 'Nueva',
    });
    expect(screen.getByRole('status')).toHaveTextContent('Propuesta guardada');
  });

  it('loads, modifies and shows API validation errors under the field', async () => {
    let intento = 0;
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'GET /api/propuestas/3': () => ({ status: 200, body: propuestas[1] }),
      'PUT /api/propuestas/3': () => {
        intento++;
        return {
          status: 400,
          body: {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Datos inválidos',
              details: [{ path: 'body.descripcion', message: 'Máximo 128 caracteres' }],
            },
          },
        };
      },
    });
    renderApp('/propuestas/3');

    const descripcion = await screen.findByLabelText(/^Descripción/);
    expect(descripcion).toHaveValue('Delivery');
    expect(screen.getByLabelText(/^PDF/)).toHaveAttribute('readonly');
    await userEvent.type(descripcion, ' urgente');
    await userEvent.click(within(barraSuperior()).getByRole('button', { name: /Guardar/ }));

    expect(await screen.findByText('Máximo 128 caracteres')).toBeInTheDocument();
    expect(intento).toBe(1);
  });

  it('deletes after confirming', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'GET /api/propuestas/3': () => ({ status: 200, body: propuestas[1] }),
      'DELETE /api/propuestas/3': () => ({ status: 204 }),
      'GET /api/propuestas': lista,
    });
    const router = renderApp('/propuestas/3');

    await screen.findByLabelText(/^Descripción/);
    await userEvent.click(within(barraInferior()).getByRole('button', { name: /Eliminar/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('¿Eliminar la propuesta?');
    expect(calls.some((c) => c.key === 'DELETE /api/propuestas/3')).toBe(false);
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/propuestas');
    });
    expect(calls.some((c) => c.key === 'DELETE /api/propuestas/3')).toBe(true);
  });

  it('shows the same buttons above and below', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'GET /api/propuestas/3': () => ({ status: 200, body: propuestas[1] }),
    });
    renderApp('/propuestas/3');
    await screen.findByLabelText(/^Descripción/);

    const nombres = (barra: HTMLElement) =>
      within(barra)
        .getAllByRole('button')
        .map((b) => b.textContent);
    expect(nombres(barraSuperior())).toEqual(['Guardar (Ctrl+G)', 'Eliminar', 'Volver (Esc)']);
    expect(nombres(barraInferior())).toEqual(nombres(barraSuperior()));
  });

  it('opens read-only for a profile without edit permission', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionSoloLectura }),
      'GET /api/propuestas/3': () => ({ status: 200, body: propuestas[1] }),
    });
    renderApp('/propuestas/3');

    expect(await screen.findByLabelText(/^Producto/)).toHaveValue('Transferencia');
    expect(screen.getByLabelText(/^Producto/)).toHaveAttribute('readonly');
    expect(screen.getByLabelText(/^Descripción/)).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: /Guardar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();
  });

  it('explains when the proposal does not exist', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'GET /api/propuestas/77': () => ({
        status: 404,
        body: { error: { code: 'NOT_FOUND', message: 'La propuesta no existe' } },
      }),
    });
    renderApp('/propuestas/77');
    expect(await screen.findByText('La propuesta no existe')).toBeInTheDocument();
  });

  it('returns to the list with Esc when nothing changed', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesionConCliente }),
      'GET /api/propuestas/3': () => ({ status: 200, body: propuestas[1] }),
      'GET /api/propuestas': lista,
    });
    const router = renderApp('/propuestas/3');
    await screen.findByLabelText(/^Descripción/);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/propuestas');
    });
  });
});
