import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = { ...sesionDePrueba, permisos: ['clientes.seleccionar', 'chileExpress.generar'] };

function api(total = 6755) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/chile-express': () => ({ status: 200, body: { total } }),
    'GET /api/chile-express/excel': () => ({ status: 200, body: {} }),
  });
}

describe('ChileExpressPage', () => {
  it('shows how many documents there are and downloads the file', async () => {
    const { calls } = api();
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:archivo'),
        revokeObjectURL: vi.fn(),
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    renderApp('/chile-express');

    expect(await screen.findByText(/Documentos en el archivo: 6\.755/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Descargar Archivo/ }));

    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });
    expect(calls.some((c) => c.key === 'GET /api/chile-express/excel')).toBe(true);
  });

  it('disables the download when there are no documents', async () => {
    api(0);
    renderApp('/chile-express');

    expect(
      await screen.findByText('No hay documentos marcados para Chilexpress.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar Archivo/ })).toBeDisabled();
  });
});
