import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { primeraInscripcionSchema, type Despacho, type PrimeraInscripcion } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Zeta' },
  permisos: [
    'clientes.seleccionar',
    'primeraInscripcion.ver',
    'primeraInscripcion.editar',
    'primeraInscripcion.eliminar',
  ],
};

/** Every field empty ('' / null / false), as a base for the fixtures. */
const vacia = Object.fromEntries(
  Object.entries(primeraInscripcionSchema.shape).map(([k, s]) => {
    const tipo = s.def.type === 'nullable' ? null : s.def.type === 'boolean' ? false : '';
    return [k, tipo];
  }),
) as unknown as PrimeraInscripcion;

const despacho = (extra: Partial<Despacho> = {}): Despacho => ({
  origen: 'BANCO',
  observaciones: '',
  placas: true,
  tag: false,
  padron: false,
  certificados: false,
  soap: false,
  solicitaDespacho: false,
  imprimirEntrega: false,
  estadoEntrega: false,
  pdfEntrega: '',
  fechaRecepcion: '',
  fechaEntrega: '02/03/2024',
  codigoDespacho: 'X1',
  fechaRecepcionChxp: '',
  fechaEntregaChxp: '',
  codigoDespachoChxp: '',
  pdfEntregaChxp: '',
  ...extra,
});

const guardada: PrimeraInscripcion = {
  ...vacia,
  id: 80,
  anoFiltro: 2024,
  ppu: 'BCDF12',
  ppuDv: '9',
  nroOperacion: 'OP1',
  nroFactura: '1234',
  estadoId: 3,
  marcaId: 5,
  modeloId: 9,
  nroMotor: 'M1',
  valorInscripcion: '62860',
  valorTramita: '0,3',
  valorServicioTag: '0',
  valorNotaria: '9999',
  valorDespachoCorreo: '1500',
  nroPlacas: '2',
  oficina: 'ALAMEDA',
  fechaDocumento: '05/01/2015',
  codigoDespachoCorreo: 'COD1',
  estadoMeraTenencia: 'INSCRITO',
  pdf: 'BCDF12.pdf',
  despachos: [despacho(), despacho({ padron: true }), despacho({ padron: true })],
};

const nueva: PrimeraInscripcion = {
  ...vacia,
  id: null,
  anoFiltro: 2024,
  nroPlacas: '2',
  oficina: 'ALAMEDA',
  valorInscripcion: '62860',
  valorTramita: '0,3',
  valorServicioTag: '0',
  chkPlacas: true,
  solicitudPrimera: true,
  despachos: [despacho({ origen: '' }), despacho({ origen: '' }), despacho({ origen: '' })],
};

const URL = '/api/primera-inscripcion';
const ficha = {
  primeraInscripcion: guardada,
  avisos: {
    duplicados: ['Ya existe el Nro.Motor en OTRO en la Factura :7 Nro Operacion :OP7'],
    f88: true,
  },
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    [`GET ${URL}/catalogos`]: () => ({
      status: 200,
      body: {
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesEntrega: [],
        tiposVehiculo: [{ id: 1, nombre: 'AUTOMOVIL' }],
        unidadesCarga: [],
        combustibles: [],
        unidadesPotencia: [],
        carrocerias: [],
        tiposDocumento: [],
        marcas: [
          { id: 5, nombre: 'MARCA' },
          { id: 6, nombre: 'OTRA MARCA' },
        ],
        observacionesCorreo: [],
        montos: {
          inscripcion: ['62860'],
          tramita: ['0,3'],
          servicioTag: ['0', '0,15'],
          notaria: ['0', '4330'],
          despachoCorreo: ['1500'],
        },
      },
    }),
    [`GET ${URL}/nueva`]: () => ({ status: 200, body: nueva }),
    [`GET ${URL}/modelos/5`]: () => ({ status: 200, body: [{ id: 9, nombre: 'MODELO' }] }),
    [`GET ${URL}/modelos/6`]: () => ({ status: 200, body: [{ id: 10, nombre: 'OTRO MODELO' }] }),
    [`GET ${URL}/buscar`]: (_body, query) => {
      if (query.get('ppu') === 'BCDF12') {
        return { status: 200, body: { ficha, varias: false, productos: ['Primera Inscripción'] } };
      }
      if (query.get('factura') === '99') {
        return { status: 200, body: { ficha: null, varias: true, productos: [] } };
      }
      return { status: 200, body: { ficha: null, varias: false, productos: [] } };
    },
    [`GET ${URL}/80`]: () => ({ status: 200, body: ficha }),
    [`GET ${URL}/cit/ABC`]: () => ({
      status: 200,
      body: { marcaId: 6, modeloId: 10, tipoVehiculoId: 1, carga: null, asientos: '5' },
    }),
    [`GET ${URL}/cliente-rut/11.111.111-1`]: () => ({
      status: 200,
      body: {
        razonSocialCliente: 'EMPRESA',
        domicilioCliente: 'CALLE 2',
        numDomicilioCliente: '20',
        complementoCliente: null,
        comunaCliente: 'NUNOA',
        ciudadCliente: 'SANTIAGO',
        persona: {
          chkRut: true,
          chkCi: false,
          chkEc: true,
          rutRepresentanteLegal: '5.555.555-5',
          nombreRepresentanteLegal: 'REPRESENTANTE',
        },
      },
    }),
    [`POST ${URL}`]: () => ({ status: 201, body: ficha }),
    [`PUT ${URL}/80`]: () => ({ status: 200, body: ficha }),
  });
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body as Record<string, unknown> | undefined;

const grupo = (nombre: string) => within(screen.getByRole('group', { name: nombre }));

describe('PrimeraInscripcionPage', () => {
  it('opens the only match with its notices and saves only the editable fields', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/primera-inscripcion?ppu=BCDF12');

    expect(await screen.findByRole('heading', { name: 'Primera Inscripción' })).toBeInTheDocument();
    expect(
      screen.getByText('Ya existe el Nro.Motor en OTRO en la Factura :7 Nro Operacion :OP7'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Debe generar el formulario 88')).toBeInTheDocument();
    expect(grupo('Tramita').getByLabelText('Estado Mera Tenencia')).toHaveValue('INSCRITO');
    // Blocks 2 and 3 show Origen read-only; block 1 edits it.
    expect(grupo('DESPACHO 1 PLACAS').getByLabelText('Origen')).not.toHaveAttribute('readonly');
    expect(grupo('DESPACHO 3 TAG').getByLabelText('Origen')).toHaveAttribute('readonly');
    // Certificates of the saved record, in their own window (top and bottom bars).
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    const [autTag] = screen.getAllByRole('button', { name: /^Aut\.TAG/ });
    expect(screen.getAllByRole('button', { name: /^Cert\.L\./ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /^Cert\.Copec/ })).toHaveLength(2);
    if (!autTag) throw new Error('sin Aut.TAG');
    await user.click(autTag);
    expect(abrir).toHaveBeenCalledWith(
      '/certificados/primeraInscripcion/tag/80',
      '_blank',
      'popup=yes',
    );

    await user.type(grupo('DESPACHO 3 TAG').getByLabelText('Observaciones'), 'nota');
    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `PUT ${URL}/80`)).toBeDefined();
    });
    const body = enviado(calls, `PUT ${URL}/80`) ?? {};
    expect(body).toMatchObject({
      ppu: 'BCDF12',
      anoFiltro: 2024,
      estadoId: 3,
      marcaId: 5,
      modeloId: 9,
      // A saved amount outside the list is kept.
      valorNotaria: '9999',
    });
    for (const campo of ['estadoMeraTenencia', 'codigoDespachoCorreo', 'pdf', 'pdfTag', 'id']) {
      expect(body).not.toHaveProperty(campo);
    }
    const despachos = body.despachos as Record<string, unknown>[];
    expect(despachos).toHaveLength(3);
    expect(despachos[2]).toMatchObject({ observaciones: 'nota', padron: true });
    expect(despachos[0]).not.toHaveProperty('codigoDespacho');
  });

  it('asks for the RUT of the client when the filter finds several', async () => {
    api();
    renderApp('/primera-inscripcion?factura=99');
    expect(
      await screen.findByRole('heading', { name: 'Nueva Primera Inscripción' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Cert\.L\./ })).not.toBeInTheDocument();
    expect(
      await screen.findAllByText('Debe ingresar el rut del cliente para buscar'),
    ).not.toHaveLength(0);
  });

  it('a new one reacts as the ASP: Factura → Causa, TAG, Rut Cliente and CIT lookups', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/primera-inscripcion');

    expect(
      await screen.findByRole('heading', { name: 'Nueva Primera Inscripción' }),
    ).toBeInTheDocument();
    const tramita = grupo('Tramita');
    await user.type(tramita.getByLabelText(/^PPU/), 'ghjk34');
    await user.type(tramita.getByLabelText('Nº Factura'), '555');
    expect(screen.getByLabelText('Nº Documento o Causa')).toHaveValue('555');

    await user.click(tramita.getByLabelText('TAG'));
    expect(screen.getByLabelText('Contrato Televia')).toBeChecked();
    expect(screen.getByLabelText('Dispositivo Televia')).toBeChecked();

    await user.type(tramita.getByLabelText('Rut Cliente'), '111111111');
    await user.click(screen.getByRole('button', { name: /Buscar los datos del cliente/ }));
    await waitFor(() => {
      expect(tramita.getByLabelText('Razón Social/Nombre Cliente')).toHaveValue('EMPRESA');
    });
    expect(tramita.getByLabelText('Nombre Rep.Legal')).toHaveValue('REPRESENTANTE');

    await user.type(grupo('Datos Vehículo').getByLabelText('Cód. CIT'), 'ABC');
    await user.click(screen.getByRole('button', { name: /Buscar marca, modelo y tipo/ }));
    await waitFor(() => {
      expect(screen.getByLabelText('Asientos')).toHaveValue('5');
    });

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `POST ${URL}`)).toBeDefined();
    });
    expect(enviado(calls, `POST ${URL}`)).toMatchObject({
      ppu: 'GHJK34',
      nroFactura: '555',
      causa: '555',
      tieneTag: true,
      valorServicioTag: '0,15',
      contratoTelevia: true,
      rutCliente: '11.111.111-1',
      chkEc: true,
      marcaId: 6,
      modeloId: 10,
      tipoVehiculoId: 1,
      nroAsientos: '5',
      // Not in the list for a new one: the first option, as the browser did.
      valorNotaria: '0',
    });
  });
});
