import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { createDatosImpresosStore, type DatosImpresosStore } from './impresos.datos.js';
import type { DatosImpresos } from './impresos.schemas.js';
import { fechaPagoTgr23, monto } from './impresos.service.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const datos: DatosImpresos = {
  solicitante: {
    nombre: 'SOLICITANTE',
    domicilio: 'CALLE 1',
    run: '1-9',
    telefono: '22222',
    comuna: 'SANTIAGO',
    mail: 'correo@ejemplo.cl',
  },
  meraTenencia: { derechoInscripcion: '3.330', total: '3.330' },
  notarios: [
    {
      id: 2,
      nombre: 'Notario Uno',
      apellidoPaterno: 'UNO',
      apellidoMaterno: 'DOS',
      nombres: 'TRES',
      calle: 'CALLE',
      numero: '1',
      complemento: '',
      telefono: '3',
      ciudad: 'SANTIAGO',
      rut: '1-9',
    },
  ],
};

const filaPrimera = {
  PPU: 'BCDF12',
  TipoVehiculo: 'CAMIONETA',
  Marca: 'UNA MARCA MUY LARGA DE AUTOS',
  Modelo: 'M',
  AnoFabricacion: 2025,
  Color: 'ROJO',
  Carga: 1000,
  UnidadCarga: 'KG',
  NroMotor: 'MOT',
  NroChasis: 'CHA',
  NroSerieVIN: 'VIN',
  Combustible: 'DIESEL',
  PesoBruto: 2500,
  UnidadPeso: null,
  PotenciaMotor: '150',
  UnidadPotencia: 'HP',
  Traccion: '4X4',
  Carroceria: 'C',
  NroEjesDisponibles: '2',
  RutAdquirente: '97004000-5',
  NombreRazonSocialAdquirente: 'BANCO',
  DireccionAdquirente: 'AHUMADA',
  NumeroDireccionAdquirente: '251',
  ComplementoDireccionAdquirente: null,
  ComunaAdquirente: 'SANTIAGO',
  CiudadAdquirente: 'SANTIAGO',
  TipoDocumento: 'FACTURA',
  NaturalezaAdquisicion: 'COMPRA',
  NroDocumento: 123,
  LugarDocumento: 'SANTIAGO',
  FechaDocumento: '01/02/2025',
  EmisorDocumento: 'EMISOR',
  RutEmisorDocumento: '1-9',
  Acreedor: null,
  PrecioVenta: 12345678.6,
  FechaHoy: '18/12/2026',
};

const filaTransferencia = {
  PPU: 'TTBF67',
  TipoVehiculo: 'CAMIONETA',
  Marca: 'GREAT WALL',
  Modelo: null,
  AnoFabricacion: 2025,
  Color: 'BLANCO',
  NroMotor: 'MOT',
  NroChasis: 'CHA',
  NroSerieVin: 'VIN',
  TipoDocumento: 'Contrato Privado',
  NroDocumento: 12628,
  LugarDocumento: 'SANTIAGO',
  FechaDocumento: '09/09/2024',
  EmisorDocumento: 'EMISOR',
  RutEmisorDocumento: null,
  PrecioVenta: 1000000,
  AvaluoFiscal: 3000000,
  NotarioID: 2,
  RutPropietarioActual: '97004000-5',
  NombreRazonSocialPropietarioActual: 'Banco',
  DireccionPropietarioActual: 'AHUMADA',
  NumeroDireccionPropietarioActual: '251',
  ComplementoDireccionPropietarioActual: null,
  ComunaPropietarioActual: 'SANTIAGO',
  RutAdquirente: '11111111-1',
  NombreRazonSocialAdquirente: 'CLIENTE',
  DireccionAdquirente: 'CALLE',
  NumeroDireccionAdquirente: '5',
  ComplementoDireccionAdquirente: 'DEPTO 3',
  ComunaAdquirente: 'PAINE',
  CiudadAdquirente: null,
  Comentario: 'OBS',
  OficinaSolicitudMT: 'alameda',
  NroSolicitudMT: 491605,
  FechaSolicitudMT: '08/11/2024',
  FechaHoy: '18/12/2026',
};

function setup(store: DatosImpresosStore = { leer: () => Promise.resolve(datos) }) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spDatosSolicitudImprimir_v2: ({ MaestroID }) => (MaestroID === 77 ? [filaPrimera] : []),
    spDatosImpresoTransferencia_v2: ({ MaestroID }) =>
      MaestroID === 88 ? [filaTransferencia] : [],
    spDatosImpresoAlzamiento_v2: ({ MaestroID }) =>
      MaestroID === 66
        ? [
            {
              MaestroID: 66,
              PPU: 'TBGH90',
              Comentario: null,
              OficinaSolicitudMT: 'ALAMEDA',
              NroSolicitudMT: 173279,
              FechaSolicitudMT: '23/04/2024',
              TipoVehiculo: 'CAMIONETA',
              Marca: 'MARCA',
              Modelo: null,
              Color: 'ROJO',
              AnoFabricacion: 2024,
              NroMotor: 'MOT',
              NroChasis: 'CHA',
              NroVin: null,
            },
          ]
        : [],
    spDatosImpresoMeraTenencia_v2: ({ MaestroID }) =>
      MaestroID === 55
        ? [
            {
              Oficina: 'ALAMEDA',
              NroOperacion: '615826',
              PPU: 'VJKD84',
              NroMotor: null,
              NroChasis: null,
              NombreRazonSocialPropietarioActual: 'Banco',
              RutPropietarioActual: '1-9',
              TituloMeraTenencia: 'Leasing',
              CalidadMeroTenedor: 'Arrendamiento',
              NombreRazonSocialMeroTenedor: 'MERO TENEDOR',
              RutMeroTenedor: '2-7',
              TipoDocumento: 'Escritura Publica',
              NaturalezaDoc: 'Arrendamiento',
              NroDocumento: 26571,
              FechaDocumento: '09/09/2025',
              LugarDocumento: 'SANTIAGO',
              Notario: 'NOTARIO',
              Observaciones: null,
            },
          ]
        : [],
    spGetDatosCliente: () => [{ RutCliente: '97.036.000-K ', Cliente: 'Banco Zeta' }],
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    datosImpresos: store,
  });
  return { app, fake };
}

type Ctx = ReturnType<typeof setup>;

function cookieOf(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', cookieOf(login))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

describe('Impresos API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('gives the Primera Inscripción solicitud with the record of the active client', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudPrimeraInscripcion/77')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({
      documento: 'solicitudPrimeraInscripcion',
      notarios: [],
      campos: {
        marca: 'UNA MARCA MUY LARG',
        carga: '1000(KG)',
        pesoBruto: '2500',
        potenciaMotor: '150(HP)',
        domicilioAdquirente: 'AHUMADA 251 ',
        comunaCiudadAdquirente: 'SANTIAGO, SANTIAGO',
        lugarFechaDocumento: 'SANTIAGO, 01/02/2025',
        precioVenta: '12.345.679',
        solicitanteNombre: 'SOLICITANTE',
        acreedor: '',
      },
    });
    expect(ctx.fake.calls.find((c) => c.proc === 'spDatosSolicitudImprimir_v2')?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 77,
    });
  });

  it('computes the TGR23 tax on the higher value and preselects the notary of the record', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/tgr23/88')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      notarioId: 2,
      notarios: [{ id: 2, apellidoPaterno: 'UNO' }],
      campos: { baseImpuesto: '3.000.000', impuesto: '45.000', precioVenta: '1.000.000' },
    });
  });

  it('gives the Alzamiento solicitud with the office, repertory and year of the Mera Tenencia request', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudAlzamiento/88')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      campos: {
        ppu: 'TTBF67',
        repertorio: '491605',
        oficina: 'alameda',
        ano: '2024',
        lugarFechaDocumento: 'SANTIAGO - 09/09/2024',
        comentario: 'OBS',
      },
    });
  });

  it('gives the Alzamiento solicitud of the Alzamiento form with the active client as seller', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/alzamiento/66')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      campos: {
        ppu: 'TBGH90',
        razonSocialVendedor: 'Banco Zeta',
        rutVendedor: '97.036.000-K',
        repertorio: '173279',
        ano: '2024',
        solicitanteNombre: 'SOLICITANTE',
      },
    });
  });

  it('gives the Mera Tenencia solicitud with the amounts and solicitante of the private file', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudMeraTenencia/55')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      campos: {
        ppu: 'VJKD84',
        repertorio: '26571',
        fechaEscritura: '09/09/2025',
        solicitanteComuna: 'SANTIAGO',
        solicitanteMail: 'correo@ejemplo.cl',
        derechoInscripcion: '3.330',
        total: '3.330',
        observaciones: '',
      },
    });
  });

  it('answers 404 when the record is not of the client', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudTransferencia/99')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(404);
  });

  it('checks the permission of the form', async () => {
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudTransferencia/88')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('answers 503 without IMPRESOS_DIR', async () => {
    ctx = setup(createDatosImpresosStore(undefined));
    const res = await request(ctx.app)
      .get('/api/impresos/solicitudTransferencia/88')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(503);
  });

  it('serves only the listed blank forms, with session', async () => {
    const cookie = await sesion(ctx);
    const ok = await request(ctx.app)
      .get('/api/impresos/fondos/solicitud.jpg')
      .set('Cookie', cookie);
    expect(ok.status).toBe(200);
    expect(ok.headers['content-type']).toBe('image/jpeg');

    const otro = await request(ctx.app)
      .get('/api/impresos/fondos/..%2Fsecreto.jpg')
      .set('Cookie', cookie);
    expect(otro.status).toBe(400);

    const sinSesion = await request(ctx.app).get('/api/impresos/fondos/solicitud.jpg');
    expect(sinSesion.status).toBe(401);
  });

  it('formats amounts and the TGR23 payment date as the ASP', () => {
    expect(monto(null)).toBe('0');
    expect(monto(1234.5)).toBe('1.235');
    expect(fechaPagoTgr23(new Date('2026-12-18T15:00:00Z'))).toBe(
      `12${' '.repeat(7)}1${' '.repeat(15)}2027`,
    );
    expect(fechaPagoTgr23(new Date('2026-03-01T02:00:00Z'))).toBe(
      `12${' '.repeat(7)}3${' '.repeat(15)}2026`,
    );
  });
});
