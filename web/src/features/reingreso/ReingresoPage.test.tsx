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
  cliente: { id: 2, nombre: 'Zeta' },
  permisos: ['clientes.seleccionar', 'reingreso.ver', 'reingreso.editar', 'reingreso.eliminar'],
};

const reingreso = {
  id: 70,
  ppu: 'BCDF12',
  ppuDv: '9',
  nroOperacion: 'OP1',
  nroSolicitudRnvm: '123456',
  entregaListado: false,
  fechaSolicitudRnvm: '05/03/2024',
  chkRut: true,
  chkEc: false,
  material: 'XYZ',
  oficina: 'SANTIAGO',
  fechaRecepcionBanco: '04/03/2024',
  estadoId: 3,
  avisoCav: true,
  correlativoEntrega: '12',
  folio: '',
  observacionesLimbo: [1],
  causaRechazo: 'Falta firma',
  solicitudBanco: false,
  fechaSolicitudBanco: '',
  documentosSolicitados: '',
  pdf: 'BCDF12.pdf',
  anoFiltro: 2024,
  rechazos: [{ nroSolicitud: '555', fecha: '15/01/2024', oficina: 'MAIPU' }],
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/reingreso/catalogos': () => ({
      status: 200,
      body: {
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
      },
    }),
    'GET /api/reingreso/BCDF12': () => ({
      status: 200,
      body: { reingreso, productos: ['Reingreso', 'Transferencia'] },
    }),
    'GET /api/reingreso/BCDF12/archivos': () => ({
      status: 200,
      body: { pdf: { nombre: 'RBCDF12.pdf', ref: 'ref.firmada' } },
    }),
    'GET /api/reingreso/GHJK34': () => ({
      status: 200,
      body: { reingreso: null, productos: [] },
    }),
    'POST /api/reingreso': (body) => ({
      status: 201,
      body: { ...reingreso, ...(body as object), id: 71, pdf: 'GHJK34.pdf' },
    }),
    'PUT /api/reingreso/BCDF12': () => ({ status: 200, body: reingreso }),
    'DELETE /api/reingreso/BCDF12': () => ({ status: 204 }),
  });
}

describe('ReingresoPage', () => {
  it('opens the Reingreso of the plate and shows its products', async () => {
    api();
    renderApp('/reingreso?ppu=BCDF12');

    expect(await screen.findByRole('heading', { name: 'Reingreso' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Patente/)).toHaveValue('BCDF12');
    expect(screen.getByLabelText('N° Solicitud')).toHaveValue('123456');
    expect(screen.getByLabelText('Nro Solicitud, rechazo 1')).toHaveValue('555');
    // As the ASP: the name of the PDF that exists, with a link that opens it in a new tab.
    await waitFor(() => {
      expect(screen.getByLabelText('Pdf')).toHaveValue('RBCDF12.pdf');
    });
    const abrir = screen.getByRole('button', { name: /Abrir RBCDF12\.pdf/ });
    expect(abrir).toHaveAttribute('type', 'button');
    expect(
      await screen.findByText('Esta PPU Tiene los siguientes productos Ingresados'),
    ).toBeInTheDocument();
  });

  it('creates a new one: fills the check digit and sends only the rechazos with a number', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso');

    const patente = await screen.findByLabelText(/^Patente/);
    await user.type(patente, 'ghjk34');
    await user.tab();
    await waitFor(() => {
      expect(screen.getByLabelText('DV')).not.toHaveValue('');
    });
    await user.type(screen.getByLabelText('Nro Solicitud, rechazo 2'), '777');
    await user.keyboard('{Control>}g{/Control}');

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'POST /api/reingreso')).toBe(true);
    });
    const enviado = calls.find((c) => c.key === 'POST /api/reingreso')?.body;
    expect(enviado).toMatchObject({
      ppu: 'GHJK34',
      estadoId: null,
      anoFiltro: new Date().getFullYear(),
      rechazos: [{ nroSolicitud: '777', fecha: '', oficina: '' }],
    });
  });

  it('asks for the Nro Solicitud of a used rechazo row', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso');

    await user.type(await screen.findByLabelText(/^Patente/), 'GHJK34');
    await user.type(screen.getByLabelText('Oficina, rechazo 1'), 'MAIPU');
    await user.keyboard('{Control>}g{/Control}');

    expect(await screen.findByText('Ingrese el Nro Solicitud (solo números)')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/reingreso')).toBe(false);
  });

  it('warns when a new plate already has a Reingreso and opens it', async () => {
    api();
    const user = userEvent.setup();
    renderApp('/reingreso');

    await user.type(await screen.findByLabelText(/^Patente/), 'BCDF12');
    await user.tab();

    expect(
      await screen.findByText('PPU ya Existe: se abrió el Reingreso guardado.'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText('N° Solicitud')).toHaveValue('123456');
    });
  });

  it('deletes after confirming', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso?ppu=BCDF12');

    const [eliminar] = await screen.findAllByRole('button', { name: /Eliminar/ });
    if (!eliminar) throw new Error('sin botón Eliminar');
    await user.click(eliminar);
    await user.click(await screen.findByRole('button', { name: 'Eliminar', hidden: false }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'DELETE /api/reingreso/BCDF12')).toBe(true);
    });
  });
});
