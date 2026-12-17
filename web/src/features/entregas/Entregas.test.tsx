import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { formatoTotal, textoCelda, ENTREGAS } from './config';
import type { ItemEntrega } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'entregas.ver', 'entregas.entregar'],
};

const item: ItemEntrega = {
  id: 10,
  ppu: 'BCDF12-9',
  nroPlacas: '2',
  nroOperacion: 'OP1',
  nroFactura: '555',
  nroSolicitud: '777',
  fechaRecepcion: '05/12/2026',
  tag: true,
  solicitudBanco: false,
  valorInscripcion: 1000,
  valorTramita: 0.3,
  valorNotaria: 500,
  valorTransferencia: 27540,
  valorCav: 840,
  valorAlzamiento: 3330,
  valorDespachoCorreo: 0,
  valorTag: 1.5,
  observaciones: 'Transferencia/Alzamiento',
};

const otro: ItemEntrega = { ...item, id: 11, ppu: 'ZZZZ99-1', observaciones: 'Transferencia' };

function api(
  entregar: () => { status: number; body?: unknown } = () => ({
    status: 201,
    body: { correlativo: 46, ano: 2026 },
  }),
) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/entregas/transferencia': () => ({
      status: 200,
      body: { ano: 2026, ultimoCorrelativo: 45, items: [item, otro] },
    }),
    'POST /api/entregas/transferencia': entregar,
    'GET /api/entregas/transferencia/2026/46': () => ({
      status: 200,
      body: {
        correlativo: 46,
        ano: 2026,
        fechaEntrega: '17/12/2026',
        observaciones: 'RECIBIDO CONFORME',
        items: [item, otro],
      },
    }),
  });
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body;

describe('entregas config', () => {
  it('writes cells and totals as the ASP', () => {
    const [ppu, , , , , , , , , , servicio] = ENTREGAS.transferencia.columnas;
    expect(ppu && textoCelda(ppu, item)).toBe('BCDF12-9');
    expect(servicio && textoCelda(servicio, item)).toBe('0,3');
    expect(formatoTotal(27540, 0)).toBe('27.540');
    expect(formatoTotal(0.3, 2)).toBe('0,30');
  });
});

describe('EntregaPage', () => {
  it('lists the pending rows with the ASP columns, all checked, and the last correlative', async () => {
    const { calls } = api();
    renderApp('/entregas/transferencia');

    expect(
      await screen.findByRole('heading', { name: 'Entrega Transferencia Cliente' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('BCDF12-9')).toBeInTheDocument();
    for (const titulo of ['Nº OPER.', 'VALOR TRANSFERENCIA', 'VALOR SERVICIO', 'OBSERVACIONES']) {
      expect(screen.getByRole('columnheader', { name: titulo })).toBeInTheDocument();
    }
    expect(screen.getByText('Transferencia/Alzamiento')).toBeInTheDocument();
    expect(screen.getByText('2 de 2 fila(s) seleccionada(s)')).toBeInTheDocument();
    expect(screen.getByText('Debe ser mayor a 45, el último de 2026.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /api/digitacion')?.body).toEqual({
      pantalla: 'entregaTransferencia',
    });
  });

  it('asks for a correlative above the last one before printing', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/entregas/transferencia');
    await screen.findByText('BCDF12-9');

    await user.type(screen.getByLabelText(/^Correlativo/), '45');
    await user.click(screen.getByRole('button', { name: /Imprimir/ }));

    expect(await screen.findByText('El Correlativo debe ser mayor a 45')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/entregas/transferencia')).toBe(false);
  });

  it('confirms, marks the chosen rows and opens the sheet in its own window', async () => {
    const { calls } = api();
    const ventana = { location: { href: '' }, close: vi.fn() };
    const abrir = vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
    const user = userEvent.setup();
    renderApp('/entregas/transferencia');
    await screen.findByText('BCDF12-9');

    await user.click(screen.getByRole('checkbox', { name: 'Imprimir ZZZZ99-1' }));
    await user.type(screen.getByLabelText(/^Correlativo/), '46');
    await user.type(screen.getByLabelText('Observaciones'), 'RECIBIDO CONFORME');
    await user.keyboard('{Control>}g{/Control}');

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/Se marcarán 1 registro\(s\).*0046-2026/)).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Marcar e imprimir' }));

    await waitFor(() => {
      expect(ventana.location.href).toBe('/entregas/transferencia/imprimir/2026/46');
    });
    expect(abrir).toHaveBeenCalledWith('', '_blank', 'popup=yes');
    expect(enviado(calls, 'POST /api/entregas/transferencia')).toEqual({
      ids: [10],
      correlativo: 46,
      observaciones: 'RECIBIDO CONFORME',
    });
  });

  it('shows the correlative taken meanwhile under the field and closes the window', async () => {
    api(() => ({
      status: 409,
      body: {
        error: {
          code: 'CORRELATIVO_INVALIDO',
          message: 'El Correlativo debe ser mayor a 46',
          details: [{ path: 'body.correlativo', message: 'El Correlativo debe ser mayor a 46' }],
        },
      },
    }));
    const ventana = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
    const user = userEvent.setup();
    renderApp('/entregas/transferencia');
    await screen.findByText('BCDF12-9');

    await user.type(screen.getByLabelText(/^Correlativo/), '46');
    await user.click(screen.getByRole('button', { name: /Imprimir/ }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Marcar e imprimir' }),
    );

    await waitFor(() => {
      expect(ventana.close).toHaveBeenCalled();
    });
    expect(
      (await screen.findAllByText('El Correlativo debe ser mayor a 46')).length,
    ).toBeGreaterThan(0);
  });
});

describe('ImprimirEntregaPage', () => {
  it('prints the sheet with the page and final totals, outside the common layout', async () => {
    api();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/entregas/transferencia/imprimir/2026/46');

    expect(
      await screen.findByRole('heading', { name: /Entrega Documentos\s*Transferencia/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByText('0046-2026')).toBeInTheDocument();
    expect(screen.getByText('BANCO ZETA')).toBeInTheDocument();
    expect(screen.getByText('RECIBIDO CONFORME')).toBeInTheDocument();
    // 20 rows per page, completed with blank rows as the ASP.
    const pagina = screen.getByRole('region', { name: 'Página 1' });
    expect(within(pagina).getAllByRole('row')).toHaveLength(1 + 20 + 2);
    const final = within(pagina).getByRole('rowheader', { name: 'Total Final' }).closest('tr');
    const celdas = within(final as HTMLElement)
      .getAllByRole('cell')
      .map((c) => c.textContent);
    // Notaria, Transferencia, Alzamiento, Despacho, CAV, Servicio and, bold, the sum of
    // Notaria + Transferencia + Alzamiento + CAV.
    expect(celdas).toEqual(['1.000', '55.080', '6.660', '0', '1.680', '0,60', '64.420']);
    expect(imprimir).toHaveBeenCalled();
  });

  it('says so when the delivery does not exist', async () => {
    api();
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/entregas/transferencia/imprimir/2026/99');
    expect(await screen.findByRole('alert')).toHaveTextContent('No encontrado');
  });
});
