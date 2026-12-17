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
  permisos: [
    'clientes.seleccionar',
    'reingresoMeraTenencia.ver',
    'reingresoMeraTenencia.editar',
    'reingresoMeraTenencia.eliminar',
  ],
};

const reingreso = {
  id: 90,
  anoFiltro: 2024,
  nroOperacion: 'OP1',
  ppu: 'BCDF12',
  ppuDv: '9',
  origen: 'BANCO',
  rutPropietario: '11.111.111-1',
  razonSocialPropietario: 'Zeta S.A.',
  tituloMeraTenenciaId: 2,
  calidadMeroTenedorId: 1,
  rutMeroTenedor: '22.222.222-2',
  rutSolicitante: '',
  telefonoSolicitante: '22223333',
  tipoDocumentoId: 1,
  naturalezaDocumentoId: 3,
  nroDocumento: '555',
  fechaDocumento: '01/02/2024',
  lugarDocumentoId: 13,
  notarioId: 7,
  tribunal: 'PRIMER JUZGADO',
  anoCausa: '2023',
  fechaIngresoRnvm: '02/02/2024',
  folio: '44',
  estadoId: 3,
  anulaEnvioRegistro: false,
  fechaAnotacion: '05/02/2024',
  fechaRecepcionBanco: '31/01/2024',
  observaciones: 'Nota',
  pdf: 'BCDF12.pdf',
  correlativo: '12',
  fechaDigitado: '06/02/2024',
  observacionesLimbo: [1],
  enviarRegistro: true,
};

const URL = '/api/reingreso-mera-tenencia';

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    [`GET ${URL}/catalogos`]: () => ({
      status: 200,
      body: {
        titulos: [{ id: 2, nombre: 'LEASING' }],
        calidades: [{ id: 1, nombre: 'ARRENDATARIO' }],
        tiposDocumento: [{ id: 1, nombre: 'PRIVADO' }],
        naturalezas: [{ id: 3, nombre: 'CONTRATO' }],
        notarios: [{ id: 7, nombre: 'NOTARIO' }],
        ciudades: [{ id: 13, nombre: 'SANTIAGO' }],
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
      },
    }),
    [`GET ${URL}/BCDF12`]: () => ({
      status: 200,
      body: { reingreso, desdeTransferencia: false, productos: ['Reingreso Mera Tenencia'] },
    }),
    [`GET ${URL}/TRAN99`]: () => ({
      status: 200,
      body: {
        reingreso: { ...reingreso, id: null, ppu: 'TRAN99', estadoId: null, pdf: '' },
        desdeTransferencia: true,
        productos: ['Transferencia'],
      },
    }),
    [`GET ${URL}/GHJK34`]: () => ({
      status: 200,
      body: { reingreso: null, desdeTransferencia: false, productos: [] },
    }),
    [`POST ${URL}`]: (body) => ({
      status: 201,
      body: { ...reingreso, ...(body as object), id: 91 },
    }),
    [`PUT ${URL}/BCDF12`]: () => ({ status: 200, body: reingreso }),
    [`DELETE ${URL}/BCDF12`]: () => ({ status: 204 }),
  });
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body;

describe('ReingresoMeraTenenciaPage', () => {
  it('opens the Reingreso MT of the plate and saves it without the read-only fields', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso-mera-tenencia?ppu=BCDF12');

    expect(
      await screen.findByRole('heading', { name: 'Reingreso Mera Tenencia' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Tribunal')).toHaveValue('PRIMER JUZGADO');
    expect(screen.getByLabelText('Fecha Digitado')).toHaveValue('06/02/2024');
    expect(screen.getByLabelText('Enviar al registro')).toBeChecked();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `PUT ${URL}/BCDF12`)).toBeDefined();
    });
    const body = enviado(calls, `PUT ${URL}/BCDF12`) as Record<string, unknown>;
    expect(body).toMatchObject({
      ppu: 'BCDF12',
      tituloMeraTenenciaId: 2,
      lugarDocumentoId: 13,
      notarioId: 7,
      estadoId: 3,
      fechaAnotacion: '05/02/2024',
      observacionesLimbo: [1],
      enviarRegistro: true,
    });
    for (const campo of ['tribunal', 'anoCausa', 'pdf', 'fechaDigitado']) {
      expect(body).not.toHaveProperty(campo);
    }
  });

  it('fills a new one with the data of the Transferencia', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso-mera-tenencia?ppu=TRAN99');

    expect(
      await screen.findByRole('heading', { name: 'Nuevo Reingreso Mera Tenencia' }),
    ).toBeInTheDocument();
    expect(
      await screen.findAllByText(
        'No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Transferencia',
      ),
    ).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `POST ${URL}`)).toMatchObject({ ppu: 'TRAN99' });
    });
  });

  it('only warns about an invalid RUT and saves it, as the ASP', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso-mera-tenencia');

    await user.type(await screen.findByLabelText(/^Patente/), 'GHJK34');
    await user.type(screen.getByLabelText(/^R\.U\.T\. Solicitante/), '123456780');
    expect(await screen.findByText('RUT inválido')).toBeInTheDocument();
    await user.keyboard('{Control>}g{/Control}');

    await waitFor(() => {
      expect(enviado(calls, `POST ${URL}`)).toMatchObject({
        ppu: 'GHJK34',
        rutSolicitante: '12.345.678-0',
        tituloMeraTenenciaId: null,
        estadoId: null,
        enviarRegistro: false,
      });
    });
  });

  it('deletes after confirming', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/reingreso-mera-tenencia?ppu=BCDF12');

    const [eliminar] = await screen.findAllByRole('button', { name: /Eliminar/ });
    if (!eliminar) throw new Error('sin botón Eliminar');
    await user.click(eliminar);
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === `DELETE ${URL}/BCDF12`)).toBe(true);
    });
  });
});
