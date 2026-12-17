import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'contratos.ver', 'contratos.editar', 'contratos.eliminar'],
};

const contrato = {
  id: 7,
  producto: 'P',
  productoNombre: 'Primera Inscripción',
  descripcion: 'Contrato de servicios',
  pdf: 'P2_CONTRATOANEXO_Contrato_de_servicios',
};

describe('Contratos y anexos', () => {
  it('lists the client documents with the contratos texts', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion }),
      'GET /api/contratos': () => ({ status: 200, body: { items: [contrato], total: 1 } }),
    });
    renderApp('/contratos');

    expect(await screen.findByRole('link', { name: 'Primera Inscripción' })).toHaveAttribute(
      'href',
      '/contratos/7',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Contratos y anexos' })).toBeVisible();
    expect(screen.getByText('1 contrato o anexo')).toBeInTheDocument();
  });

  it('creates a document through the contratos endpoint and returns to the list', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion }),
      'POST /api/contratos': () => ({ status: 201, body: contrato }),
      'GET /api/contratos': () => ({ status: 200, body: { items: [contrato], total: 1 } }),
    });
    const router = renderApp('/contratos/nueva');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nuevo contrato o anexo' }),
    ).toBeVisible();
    await userEvent.click(screen.getByLabelText(/^Producto/, { selector: 'input' }));
    await userEvent.click(await screen.findByTitle('Primera Inscripción'));
    await userEvent.type(screen.getByLabelText(/^Descripción/), 'Contrato de servicios');
    const barra = screen.getByRole('toolbar', { name: 'Acciones (final)' });
    await userEvent.click(within(barra).getByRole('button', { name: /Guardar/ }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/contratos');
    });
    expect(calls.find((c) => c.key === 'POST /api/contratos')?.body).toEqual({
      producto: 'P',
      descripcion: 'Contrato de servicios',
    });
  });
});
