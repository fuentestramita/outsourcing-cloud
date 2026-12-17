import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Prueba' },
  permisos: ['clientes.seleccionar', 'controlPagos.ver', 'controlPagos.editar'],
};

const registro = (id: number, ppu: string) => ({
  id,
  origen: 'BANCO',
  fechaRecepcionBanco: '05/03/2024',
  fechaCarga: '',
  tipoProducto: 'MERA TENENCIA',
  nroOperacion: `OP${String(id)}`,
  material: '',
  ppu,
  rut: '3333333-3',
  estado: 'INSCRITO',
  folio: 123,
  pdf: 'ME12-2024.pdf',
  enlacePdf: { nombre: 'ME12-2024.pdf', ref: 'ref-12' },
  nroDoctoReembolso: 456,
  periodoEntregaReembolso: '03/2024',
  fechaDepositoReembolso: '10/04/2024',
  montoReembolso: 45000,
  nroFacturaCobro: null,
  periodoEntregaCobro: '',
  nroDoctoPagoCobro: '',
  fechaDepositoCobro: '',
  montoFacturaCobro: null,
  valorServicio: 1500.5,
  valorInscripcion: null,
  valorTransferencia: null,
  valorNotaria: 3000,
  valorCav: 1000,
  valorCorreo: 500,
  valorTgr: null,
  valorAnotacion: 7000,
});

const pagina = {
  vista: 'M',
  items: [registro(9, 'BCDF12'), registro(8, 'GHJK34')],
  total: 2,
  totalReembolso: 23000,
  totalServicios: 3001,
  page: 1,
  pageSize: 50,
};

function api(conSesion = sesion) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: conSesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/control-pagos': () => ({ status: 200, body: pagina }),
    'POST /api/control-pagos/reembolso': () => ({ status: 200, body: { asignados: 2 } }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/control-pagos').map((c) => c.search);

describe('ListaControlPagosPage', () => {
  it('shows the columns of the product, the totals and the payment data', async () => {
    const { calls } = api();
    renderApp('/control-pagos?producto=M');

    expect(await screen.findByText('BCDF12')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Valor Anotación' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nro.Operación' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Valor TGR' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Abrir ME12-2024\.pdf/ })).toHaveLength(2);
    expect(screen.getAllByText('45.000')).toHaveLength(2);
    const totales = screen.getByLabelText('Totales del listado');
    expect(totales).toHaveTextContent('Total reembolso23.000');
    expect(totales).toHaveTextContent('Total servicios3.001,00');
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('sends the filters to the API and keeps them in the URL', async () => {
    const { calls } = api();
    const router = renderApp('/control-pagos');

    await userEvent.type(await screen.findByLabelText('PPU'), 'bcdf12');
    await userEvent.type(screen.getByLabelText('N° entrega desde'), '4');
    await userEvent.type(screen.getByLabelText('Entrega desde'), '01032024');
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe(
        '?ppu=BCDF12&correlativoDesde=4&entregaDesde=01%2F03%2F2024',
      );
    });
    await waitFor(() => {
      const ultima = new URLSearchParams(busquedas(calls).at(-1));
      expect(ultima.get('ppu')).toBe('BCDF12');
      expect(ultima.get('correlativoDesde')).toBe('4');
      expect(ultima.get('ano')).toBe(String(new Date().getFullYear()));
    });
  });

  it('assigns a reimbursement to every row of the applied filters', async () => {
    const { calls } = api();
    renderApp('/control-pagos?producto=M&ano=todos');

    await screen.findByText('BCDF12');
    await userEvent.click(screen.getByRole('button', { name: /Asignar reembolso/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('los 2 registros del listado');

    await userEvent.click(within(dialogo).getByRole('button', { name: /Asignar a 2/ }));
    expect(
      await within(dialogo).findByText('Ingrese al menos un dato para asignar'),
    ).toBeInTheDocument();

    await userEvent.type(within(dialogo).getByLabelText('N° documento'), '123');
    await userEvent.type(within(dialogo).getByLabelText('Monto'), '45000,5');
    await userEvent.click(within(dialogo).getByRole('button', { name: /Asignar a 2/ }));

    await waitFor(() => {
      expect(calls.find((c) => c.key === 'POST /api/control-pagos/reembolso')?.body).toEqual({
        filtros: { producto: 'M', ano: 'todos' },
        datos: { nroDocto: '123', periodoEntrega: '', fechaDeposito: '', monto: 45000.5 },
      });
    });
  });

  it('hides the assignments without the edit permission', async () => {
    api({ ...sesion, permisos: ['clientes.seleccionar', 'controlPagos.ver'] });
    renderApp('/control-pagos');

    expect(await screen.findByText('BCDF12')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Asignar reembolso/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar cobros/ })).toBeInTheDocument();
  });
});

describe('consulta de control de pagos en la URL', () => {
  const hoy = new Date(2026, 5, 1);

  it('defaults to the current year and ignores invalid values', () => {
    expect(
      leerConsulta(new URLSearchParams('producto=X&ano=1990&correlativoDesde=0&page=0'), hoy),
    ).toEqual({ ano: 2026, page: 1, pageSize: 50 });
    expect(
      leerConsulta(new URLSearchParams('producto=D&ano=todos&entregaHasta=31/03/2024'), hoy),
    ).toEqual({ producto: 'D', ano: 'todos', entregaHasta: '31/03/2024', page: 1, pageSize: 50 });
  });
});
