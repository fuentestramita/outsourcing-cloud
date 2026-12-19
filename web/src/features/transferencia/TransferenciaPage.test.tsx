import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { derechoMunicipal } from './derecho-municipal';
import { transferenciaSchema, type Transferencia } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 3, nombre: 'Zeta' },
  permisos: [
    'clientes.seleccionar',
    'transferencia.ver',
    'transferencia.editar',
    'transferencia.eliminar',
  ],
};

/** Every field empty, built from the response schema. */
const vacia = Object.fromEntries(
  Object.entries(transferenciaSchema.shape).map(([k, s]) => [
    k,
    s instanceof z.ZodBoolean
      ? false
      : s instanceof z.ZodArray
        ? []
        : s instanceof z.ZodString
          ? ''
          : null,
  ]),
) as unknown as Transferencia;

const transferencia: Transferencia = {
  ...vacia,
  id: 90,
  aBanco: true,
  anoFiltro: 2024,
  ppu: 'BCDF12',
  ppuDv: '9',
  nroOperacion: 'OP1',
  estadoId: 3,
  estadoAlzamiento: 'EN PROCESO',
  observacionesLimbo: [1],
  valorTramita: '0,3',
  valorNotaria: '0',
  valorTransferencia: '99999',
  valorCav: '840',
  valorDespachoCorreo: '0',
  meraTenencia: true,
  pdf: 'BCDF12.pdf',
  codigoDespachoCorreo: 'COD1',
  propietarioActual: '11.111.111-1',
  rutPropietarioActual: '11.111.111-1',
  razonSocialPropietarioActual: 'BANCO DE PRUEBA',
  direccionPropietarioActual: 'CALLE UNO',
};

const nueva: Transferencia = {
  ...vacia,
  anoFiltro: 2026,
  valorTramita: '0,3',
  valorNotaria: '0',
  valorTransferencia: '27540',
  valorCav: '840',
  valorDespachoCorreo: '0',
  notarioId: 247,
};

function api(recurso = 'transferencia') {
  const rutas = {
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/transferencia/catalogos': () => ({
      status: 200,
      body: {
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
        tiposVehiculo: [{ id: 1, nombre: 'AUTOMOVIL' }],
        marcas: [{ id: 5, nombre: 'MARCA' }],
        observacionesCorreo: [],
        tiposDocumento: [{ id: 1, nombre: 'FACTURA' }],
        notarios: [{ id: 247, nombre: 'NOTARIO' }],
        montos: {
          tramita: ['0,3'],
          notaria: ['0', '3330'],
          transferencia: ['27540'],
          cav: ['840'],
          despachoCorreo: ['0'],
        },
      },
    }),
    'GET /api/transferencia/formulario-nuevo': () => ({ status: 200, body: nueva }),
    'GET /api/transferencia/modelos/5': () => ({ status: 200, body: [] }),
    'GET /api/transferencia/BCDF12/archivos': () => ({
      status: 200,
      body: { pdf: null, pdfEntrega: { nombre: 'COD1.pdf', ref: 'ref.cod1' } },
    }),
    'GET /api/transferencia/BCDF12': () => ({
      status: 200,
      body: { transferencia, desdePrimeraInscripcion: false, productos: ['Transferencia'] },
    }),
    'GET /api/transferencia/PRIM99': () => ({
      status: 200,
      body: {
        transferencia: { ...nueva, ppu: 'PRIM99', ppuDv: '1', color: 'ROJO', aBanco: true },
        desdePrimeraInscripcion: true,
        productos: ['Primera Inscripción'],
      },
    }),
    'POST /api/transferencia': (body) => ({
      status: 201,
      body: { ...nueva, ...(body as object), id: 91 },
    }),
    'PUT /api/transferencia/BCDF12': () => ({ status: 200, body: transferencia }),
    'DELETE /api/transferencia/BCDF12': () => ({ status: 204 }),
  } satisfies Parameters<typeof fakeApi>[0];
  return fakeApi(
    Object.fromEntries(
      Object.entries(rutas).map(([k, v]) => [
        k.replace('/api/transferencia', `/api/${recurso}`),
        v,
      ]),
    ),
  );
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body;

describe('derechoMunicipal', () => {
  it('takes 1.5 % of the higher of Precio Venta and Avalúo Fiscal', () => {
    expect(derechoMunicipal('2000000', '1000000')).toBe('30000');
    expect(derechoMunicipal('1000000', '2000000')).toBe('30000');
    expect(derechoMunicipal('', '1000')).toBe('15');
    expect(derechoMunicipal('5000', '')).toBe('');
  });
});

describe('TransferenciaPage', () => {
  it('opens the Transferencia of the plate and saves only the editable fields', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/transferencia?ppu=BCDF12');

    expect(
      await screen.findByRole('heading', { name: 'Transferencia a Banco' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nro.Operación')).toHaveValue('OP1');
    expect(screen.getAllByRole('button', { name: /^Cert\.Copec/ })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Aut\.TAG/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Estado Alzamiento')).toHaveValue('EN PROCESO');
    await waitFor(() => {
      expect(screen.getByLabelText('PDF Entrega')).toHaveValue('COD1.pdf');
    });
    expect(screen.getByRole('button', { name: /Abrir COD1\.pdf/ })).toBeInTheDocument();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'PUT /api/transferencia/BCDF12')).toBeDefined();
    });
    const body = enviado(calls, 'PUT /api/transferencia/BCDF12') as Record<string, unknown>;
    expect(body).toMatchObject({
      ppu: 'BCDF12',
      anoFiltro: 2024,
      estadoId: 3,
      marcaId: null,
      observacionesLimbo: [1],
      valorTransferencia: '99999',
      meraTenencia: true,
    });
    for (const campo of ['id', 'aBanco', 'pdf', 'estadoAlzamiento', 'fechaEntrega', 'pdfEntrega']) {
      expect(body).not.toHaveProperty(campo);
    }
  });

  it('works on "B" records in /transferencia-banco, without certificates', async () => {
    const { calls } = api('transferencia-banco');
    const user = userEvent.setup();
    renderApp('/transferencia-banco?ppu=BCDF12');

    expect(
      await screen.findByRole('heading', { name: 'Transferencia a Banco' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Imprimir TGR23/ })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Cert\./ })).not.toBeInTheDocument();
    expect(enviado(calls, 'POST /api/digitacion')).toMatchObject({
      pantalla: 'transferenciaBanco',
    });

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'PUT /api/transferencia-banco/BCDF12')).toBeDefined();
    });
  });

  it('takes a new one from the Primera Inscripción', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/transferencia?ppu=PRIM99');

    // As the ASP, the title says "a Banco" or "a Cliente" whenever the form shows data.
    expect(
      await screen.findByRole('heading', { name: 'Transferencia a Banco' }),
    ).toBeInTheDocument();
    expect(
      await screen.findAllByText(
        'No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Primera inscripcion',
      ),
    ).not.toHaveLength(0);
    expect(screen.getByLabelText('Color')).toHaveValue('ROJO');
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Cert\.L\./ })).not.toBeInTheDocument();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'POST /api/transferencia')).toMatchObject({
        ppu: 'PRIM99',
        color: 'ROJO',
      });
    });
  });

  it('reacts as the ASP while typing a new one', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/transferencia');

    const patente = await screen.findByLabelText(/^Patente/);
    await user.type(patente, 'bcdf12');
    await user.tab();
    expect(screen.getByLabelText('DV')).not.toHaveValue('');

    await user.type(screen.getByLabelText('Nro.Factura'), '555');
    expect(screen.getByLabelText('N° Documento')).toHaveValue('555');

    await user.type(screen.getByLabelText('Precio Venta'), '2000000');
    await user.type(screen.getByLabelText('Avaluo Fiscal'), '1000000');
    await user.tab();
    expect(screen.getByLabelText('Derecho Municipal')).toHaveValue('30000');

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, 'POST /api/transferencia')).toMatchObject({
        ppu: 'BCDF12',
        nroDocumento: '555',
        derechoMunicipal: '30000',
        valorTransferencia: '27540',
        notarioId: 247,
      });
    });
  });

  it('a new Propietario Actual replaces the RUT and empties its data', async () => {
    api();
    const user = userEvent.setup();
    renderApp('/transferencia?ppu=BCDF12');

    const propietario = await screen.findByLabelText('Propietario Actual');
    await user.clear(propietario);
    await user.type(propietario, '22');

    expect(screen.getByLabelText('Razón Social / Nombres')).toHaveValue('');
    expect(screen.getAllByLabelText('Calle')[1]).toHaveValue('');
  });

  it('deletes after confirming', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/transferencia?ppu=BCDF12');

    const [eliminar] = await screen.findAllByRole('button', { name: /Eliminar/ });
    if (!eliminar) throw new Error('sin botón Eliminar');
    await user.click(eliminar);
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'DELETE /api/transferencia/BCDF12')).toBe(true);
    });
  });
});
