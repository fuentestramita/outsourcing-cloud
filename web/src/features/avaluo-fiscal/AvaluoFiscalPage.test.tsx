import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'avaluoFiscal.ver'],
};

const pagina = (total: number) => ({
  items:
    total === 0
      ? []
      : [
          {
            ppu: 'BCDF12',
            nroOperacion: '7788',
            avaluoFiscal: 12_500_000,
            tasa: 1.5,
            derechoMunicipal: 187_500,
          },
        ],
  total,
  page: 1,
  pageSize: 50,
});

function api(total = 1) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/avaluo-fiscal': () => ({ status: 200, body: pagina(total) }),
    'GET /api/avaluo-fiscal/excel': () => ({ status: 200, body: 'xlsx' }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
  });
}

describe('AvaluoFiscalPage', () => {
  it('shows the rows with formatted amounts and records the time of use', async () => {
    const { calls } = api();
    renderApp('/avaluo-fiscal');

    expect(await screen.findByText('BCDF12')).toBeInTheDocument();
    expect(screen.getByText('12.500.000')).toBeInTheDocument();
    expect(screen.getByText('1,5')).toBeInTheDocument();
    expect(screen.getByText('187.500')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–1 de 1')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(calls.find((c) => c.key === 'POST /api/digitacion')?.body).toEqual({
      pantalla: 'avaluoFiscal',
    });
  });

  it('downloads the Excel file', async () => {
    const { calls } = api();
    const crear = vi.fn(() => 'blob:archivo');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: crear, revokeObjectURL: vi.fn() }));
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    renderApp('/avaluo-fiscal');
    await screen.findByText('BCDF12');

    await userEvent.click(screen.getByRole('button', { name: /Exportar a Excel/ }));

    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });
    expect(calls.some((c) => c.key === 'GET /api/avaluo-fiscal/excel')).toBe(true);
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it('says there is no data and disables the export', async () => {
    api(0);
    renderApp('/avaluo-fiscal');

    expect(await screen.findByText('No hay datos para generar el archivo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar a Excel/ })).toBeDisabled();
  });
});
