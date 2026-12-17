import { screen, waitFor, within } from '@testing-library/react';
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
  permisos: ['clientes.seleccionar', 'despachoCorreo.imprimir', 'despachoCorreo.reimprimir'],
};

const hoja = {
  id: 1,
  tipoSolicitudId: 'T',
  banco: 'BANCO ZETA',
  ppu: 'BCDF12-9',
  entrega: '15/2026',
  tipoSolicitud: 'Transferencia',
  codigo: 'C1TRAM0001',
  cliente: 'COMPRADOR DOS',
  nroOperacion: '7788',
  direccion: 'AVENIDA 5,COMUNA - CIUDAD',
  contacto: 'Contacto Uno',
  telefono: '22223333',
  documentos: ['Pago de F23 TGR', 'Cesion de Derechos'],
};

function api(total = 3) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/despacho-correo/pendientes': () => ({ status: 200, body: { total } }),
    'POST /api/despacho-correo/masivo': () => ({ status: 200, body: { hojas: [hoja] } }),
    'POST /api/despacho-correo/reimpresion/900': () => ({
      status: 200,
      body: { hojas: [{ ...hoja, id: 900 }] },
    }),
    'GET /api/despacho-correo/reimpresion': () => ({
      status: 200,
      body: {
        items: [{ id: 900, producto: 'Transferencia', ppu: 'BCDF12' }],
        total: 1,
        page: 1,
        pageSize: 50,
      },
    }),
  });
}

describe('DespachoMasivoPage', () => {
  it('shows the pending count, warns and opens the print view in its own window', async () => {
    api();
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    renderApp('/despacho-correo');

    expect(await screen.findByText('Despachos pendientes: 3.')).toBeInTheDocument();
    expect(screen.getByText(/quedan marcados como impresos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(abrir).toHaveBeenCalledWith('/despacho-correo/imprimir', '_blank', 'popup=yes');
  });

  it('does not offer printing without pending sheets', async () => {
    api(0);
    renderApp('/despacho-correo');

    expect(
      await screen.findByText('No hay despachos pendientes de impresión.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
  });
});

describe('ReimpresionPage', () => {
  it('lists the dispatches with the ASP columns and re-prints one', async () => {
    const { calls } = api();
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    renderApp('/despacho-correo/reimprimir?producto=T&ano=-1');

    expect(await screen.findByText('BCDF12')).toBeInTheDocument();
    for (const titulo of ['#', 'Producto', 'PPU']) {
      expect(screen.getByRole('columnheader', { name: titulo })).toBeInTheDocument();
    }
    const search = calls.find((c) => c.key === 'GET /api/despacho-correo/reimpresion')?.search;
    expect(search).toContain('producto=T');
    expect(search).toContain('ano=-1');

    await userEvent.click(screen.getByRole('button', { name: /Imprimir el despacho de BCDF12/ }));
    expect(abrir).toHaveBeenCalledWith('/despacho-correo/imprimir/900', '_blank', 'popup=yes');
  });
});

describe('ImprimirDespachosPage', () => {
  it('asks for the sheets once, shows them outside the layout and prints', async () => {
    const { calls } = api();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/despacho-correo/imprimir');

    const hojaImpresa = await screen.findByRole('article', { name: 'Despacho C1TRAM0001' });
    expect(within(hojaImpresa).getByText('COMPRADOR DOS')).toBeInTheDocument();
    expect(within(hojaImpresa).getByText('N° Entrega : 15/2026')).toBeInTheDocument();
    expect(
      within(hojaImpresa).getByRole('img', { name: 'Código de barras C1TRAM0001' }),
    ).toBeInTheDocument();
    expect(
      within(hojaImpresa)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Pago de F23 TGR', 'Cesion de Derechos']);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(imprimir).toHaveBeenCalled();
    });
    expect(calls.filter((c) => c.key === 'POST /api/despacho-correo/masivo')).toHaveLength(1);
  });

  it('re-prints one dispatch by its id', async () => {
    const { calls } = api();
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/despacho-correo/imprimir/900');

    expect(await screen.findByRole('article')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/despacho-correo/reimpresion/900')).toBe(true);
  });
});
