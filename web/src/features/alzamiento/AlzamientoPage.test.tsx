import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { OTRO_REGISTRO } from '../formulario-producto/comun';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Zeta' },
  permisos: [
    'clientes.seleccionar',
    'alzamiento.ver',
    'alzamiento.editar',
    'alzamiento.eliminar',
    'transferencia.ver',
  ],
};

const alzamiento = {
  id: 80,
  anoFiltro: 2024,
  ppu: 'BCDF12',
  ppuDv: '9',
  fechaRecepcionBanco: '04/03/2024',
  nroOperacion: 'OP1',
  observacionEntregaId: 2,
  material: 'BANCO',
  inscripcionOriginal: false,
  estadoTransferencia: 'EN PROCESO',
  fechaIngresoRnvm: '06/03/2024',
  estadoId: 3,
  comentario: 'Nota',
  fechaSolicitudRnvm: '05/03/2024',
  chkRut: false,
  chkEc: true,
  pdf: 'BCDF12.pdf',
  nroSolicitudRnvm: '123456',
  folio: '99',
  oficina: 'SANTIAGO',
  observacionesLimbo: [1],
  valorTramita: '-1',
  valorNotaria: '4330',
  valorAnotacion: '4330',
  entregaAlzamiento: true,
  oficinaSolicitudMt: 'MAIPU',
  nroSolicitudMt: '777',
  fechaSolicitudMt: '07/03/2024',
  anotacionMeraTenencia: true,
  anotacionProhibiciones: false,
  declaracionJurada: true,
  mandatoSeguro: false,
  copiaContratoLeasing: false,
  escrituraAlzamiento: true,
  factura: false,
  actaEntregaVoluntaria: false,
  ordenJudicial: false,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/alzamiento/catalogos': () => ({
      status: 200,
      body: {
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
        observacionesEntrega: [
          { id: 1, texto: 'Alzamiento' },
          { id: 2, texto: 'Corrección' },
        ],
        montos: { tramita: ['0,15', '0,2'], notaria: ['3330', '4330'], anotacion: ['4330'] },
      },
    }),
    'GET /api/alzamiento/BCDF12': () => ({
      status: 200,
      body: { alzamiento, desdeTransferencia: false, productos: ['Alzamiento'] },
    }),
    'GET /api/alzamiento/TRAN99': () => ({
      status: 200,
      body: {
        alzamiento: { ...alzamiento, id: null, ppu: 'TRAN99', estadoId: null, pdf: '' },
        desdeTransferencia: true,
        productos: ['Transferencia'],
      },
    }),
    'GET /api/alzamiento/GHJK34': () => ({
      status: 200,
      body: { alzamiento: null, desdeTransferencia: false, productos: [] },
    }),
    'POST /api/listas/valorNotaria': (body) =>
      (body as { valor: string }).valor === '4330'
        ? {
            status: 409,
            body: {
              error: { code: 'VALOR_DUPLICADO', message: 'El valor "4330" ya existe en la lista' },
            },
          }
        : { status: 201, body: { valor: (body as { valor: string }).valor } },
    'POST /api/alzamiento': (body) => ({
      status: 201,
      body: { ...alzamiento, ...(body as object), id: 81, pdf: 'X.pdf', estadoTransferencia: '' },
    }),
    'PUT /api/alzamiento/BCDF12': () => ({ status: 200, body: alzamiento }),
    'DELETE /api/alzamiento/BCDF12': () => ({ status: 204 }),
  });
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body;

describe('AlzamientoPage', () => {
  it('adds an amount to its list, chooses it and keeps the rest of the form', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/alzamiento?ppu=BCDF12');

    const comentario = await screen.findByDisplayValue('Nota');
    await user.type(comentario, ' 2');
    await user.click(screen.getByRole('button', { name: 'Agregar a Valor Notaria' }));
    const dialogo = await screen.findByRole('dialog');
    const texto = within(dialogo).getByLabelText(/Texto/);

    // Already in the list: the message goes under the field and the dialog stays open.
    await user.type(texto, '4330');
    await user.keyboard('{Control>}g{/Control}{Enter}');
    expect(await within(dialogo).findByText(/ya existe/)).toBeInTheDocument();

    await user.clear(texto);
    await user.type(texto, '5550{Enter}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(enviado(calls, 'PUT /api/alzamiento/BCDF12')).toBeUndefined();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'PUT /api/alzamiento/BCDF12')).toMatchObject({
        valorNotaria: '5550',
        comentario: 'Nota 2',
      });
    });
  });

  it('warns when the list asked for another record of the same plate', async () => {
    api();
    renderApp('/alzamiento?ppu=BCDF12&registro=85');
    expect((await screen.findAllByText(OTRO_REGISTRO)).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Se abrió el registro 80, no el 85/)).toBeInTheDocument();
  });

  it('does not warn when the opened record is the one of the list', async () => {
    api();
    renderApp('/alzamiento?ppu=BCDF12&registro=80');
    expect(await screen.findByLabelText('Estado Transferencia')).toHaveValue('EN PROCESO');
    expect(screen.queryByText(OTRO_REGISTRO)).not.toBeInTheDocument();
  });

  it('opens the Alzamiento of the plate and keeps an amount that is not in the list', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/alzamiento?ppu=BCDF12');

    expect(await screen.findByRole('heading', { name: 'Alzamiento' })).toBeInTheDocument();
    expect(screen.getByLabelText('Estado Transferencia')).toHaveValue('EN PROCESO');
    expect(screen.getByRole('link', { name: 'Ver Transferencia' })).toHaveAttribute(
      'href',
      '/transferencia?ppu=BCDF12',
    );
    expect(screen.getByLabelText('N° Solicitud MT')).toHaveValue('777');
    expect(screen.getByLabelText('Declaración Jurada')).toBeChecked();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'PUT /api/alzamiento/BCDF12')).toBeDefined();
    });
    const body = enviado(calls, 'PUT /api/alzamiento/BCDF12') as Record<string, unknown>;
    expect(body).toMatchObject({
      ppu: 'BCDF12',
      valorTramita: '-1',
      observacionEntregaId: 2,
      estadoId: 3,
      observacionesLimbo: [1],
    });
    expect(body).not.toHaveProperty('pdf');
    expect(body).not.toHaveProperty('estadoTransferencia');
  });

  it('fills a new one with the data of the Transferencia', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/alzamiento?ppu=TRAN99');

    expect(await screen.findByRole('heading', { name: 'Nuevo Alzamiento' })).toBeInTheDocument();
    expect(
      await screen.findAllByText(
        'No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Transferencia',
      ),
    ).not.toHaveLength(0);
    expect(screen.getByLabelText(/^Patente/)).toHaveValue('TRAN99');
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'POST /api/alzamiento')).toMatchObject({ ppu: 'TRAN99' });
    });
  });

  it('proposes the amounts of the ASP in a new one', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/alzamiento');

    await user.type(await screen.findByLabelText(/^Patente/), 'GHJK34');
    await user.keyboard('{Control>}g{/Control}');

    await waitFor(() => {
      expect(enviado(calls, 'POST /api/alzamiento')).toMatchObject({
        ppu: 'GHJK34',
        valorTramita: '0,15',
        valorNotaria: '3330',
        valorAnotacion: '4330',
        observacionEntregaId: null,
        estadoId: null,
      });
    });
  });

  it('deletes after confirming', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/alzamiento?ppu=BCDF12');

    const [eliminar] = await screen.findAllByRole('button', { name: /Eliminar/ });
    if (!eliminar) throw new Error('sin botón Eliminar');
    await user.click(eliminar);
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'DELETE /api/alzamiento/BCDF12')).toBe(true);
    });
  });
});
