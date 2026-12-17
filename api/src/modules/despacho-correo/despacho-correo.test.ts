import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { HojaDespacho } from './hoja.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

/** bit columns of spSelDespachosImpresion: NULL unless a test checks them. */
const MARCAS = Object.fromEntries(
  [
    'chkFotocopiaLegalizada',
    'chkFotocopiaLegalizadaDI',
    'chk1U',
    'chk2U',
    'chk3U',
    'chk4U',
    'chkSolicitudPrimera',
    'chkCertificadoLeasing',
    'chkCertificadoCombustibles',
    'chkContratoTelevia',
    'chkConvenioPAC',
    'chkDispositivoTelevia',
    'chkContratoLeasing',
    'chkPadron',
    'SolicitudTransferencia',
    'SolicitudAlzamiento',
    'FacturaTransferencia',
    'CertificadoAnotacionesVigentes',
    'PagoF23TGR',
    'BoletaNotaria',
    'CesionDerechos',
    'PendienteContrato',
    'PendienteAnotacionMeratenencia',
    'DespachoExterno',
    'FotocopiaLegalizadaNotaCredito',
    'FotocopiaLegalizadaCert5594',
    'FotocopiaRUTBanco',
    'Cuponeras',
    'Escrituras',
    'Modificacion',
    'chkDetalleValores',
    'chkCompraventa',
    'chkOrdenJudicial',
    'InformativoSeguro',
  ].map((m) => [m, null]),
);

/** A row of spSelDespachosImpresion with every mark off. */
function despacho(campos: Record<string, unknown>) {
  return {
    ...MARCAS,
    MaestroID: 1,
    codigodespachocorreo: 'C1TRAM00000000000001',
    ClienteID: 2,
    Cliente: 'BANCO ZETA',
    PPU: 'BCDF12',
    CorrelativoEntrega: 15,
    AnoCorrelativo: 2026,
    NroOperacion: '7788',
    TipoSolicitudID: 'P',
    TipoSolicitud: 'Primera Inscripción',
    RazonSocialCliente: 'Cliente Uno',
    DomicilioCliente: 'Calle',
    NumDomicilioCliente: '12',
    ComplementoCliente: null,
    ComunaCliente: 'Comuna',
    CiudadCliente: 'Ciudad',
    Contacto: 'Contacto Uno',
    TelefonoContacto: '22223333',
    NroPlacas: 2,
    NombreRazonSocialAdquirente: 'comprador dos',
    DireccionAdquirente: 'avenida',
    NumeroDireccionAdquirente: '5',
    ComplementoDireccionAdquirente: 'depto 3',
    ComunaAdquirente: 'otra comuna',
    CiudadAdquirente: 'otra ciudad',
    ImprimirParaDespachoPadron: false,
    CodigoDespachoPadron: 'PADRON01',
    chkPlacas: 0,
    ...campos,
  };
}

const pendientes = [
  despacho({
    MaestroID: 1,
    chkPlacas: 1,
    chkFotocopiaLegalizadaDI: true,
    chk2U: true,
    chk4U: true,
    SolicitudTransferencia: true,
  }),
  despacho({
    MaestroID: 2,
    TipoSolicitudID: 'T',
    TipoSolicitud: 'Transferencia',
    CesionDerechos: true,
    PagoF23TGR: true,
    chkPlacas: 1,
    ImprimirParaDespachoPadron: true,
  }),
  despacho({
    MaestroID: 3,
    TipoSolicitudID: 'Z',
    TipoSolicitud: 'Documentos',
    PPU: null,
    Cuponeras: true,
  }),
  despacho({ MaestroID: 4, TipoSolicitudID: 'M', TipoSolicitud: 'Mera Tenencia', chkPadron: true }),
];

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spSelDespachosImpresion: ({ maestroID }) =>
      maestroID === -1
        ? pendientes
        : [
            despacho({ MaestroID: maestroID, ClienteID: maestroID === 900 ? 2 : 3 }),
            despacho({ MaestroID: maestroID, ClienteID: 7, TipoSolicitudID: 'Z' }),
          ],
    spLimpiaDespachoCorreo: () => [],
    spLimpiaDespachoCorreoDocumento: () => [],
    spListaImpresionDespachoCorreo: () => [
      { TotalRegistros: 130, MaestroID: 900, TipoSolicitud: 'Transferencia', PPU: 'BCDF12' },
    ],
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
  });
  return { app, fake };
}

type Ctx = ReturnType<typeof setup>;
const CSRF = { 'X-Requested-With': 'tramita' };

function cookieOf(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

async function login(ctx: Ctx, usuario = '11.111.111-1') {
  return cookieOf(
    await request(ctx.app).post('/api/auth/login').set(CSRF).send({ usuario, clave: 'x' }),
  );
}

async function conCliente(ctx: Ctx, usuario = '11.111.111-1') {
  return cookieOf(
    await request(ctx.app)
      .put('/api/auth/cliente')
      .set(CSRF)
      .set('Cookie', await login(ctx, usuario))
      .send({ clienteId: 2 }),
  );
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

describe('despacho correo API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is for profiles 0, 1 and 3; the mass print needs no active client', async () => {
    const perfil4 = await login(ctx, '44.444.444-4');
    const masivo4 = await request(ctx.app)
      .post('/api/despacho-correo/masivo')
      .set(CSRF)
      .set('Cookie', perfil4);
    expect(masivo4.status).toBe(403);
    const pendientes1 = await request(ctx.app)
      .get('/api/despacho-correo/pendientes')
      .set('Cookie', await login(ctx, '22.222.222-2'));
    expect(pendientes1.status).toBe(200);
    expect(pendientes1.body).toEqual({ total: 4 });
    expect(llamadas(ctx, 'spLimpiaDespachoCorreo')).toHaveLength(0);
  });

  it('prints every pending sheet with the ASP rules and marks them', async () => {
    const res = await request(ctx.app)
      .post('/api/despacho-correo/masivo')
      .set(CSRF)
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    const [p, t, z, m] = (res.body as { hojas: HojaDespacho[] }).hojas;
    expect(p).toMatchObject({
      id: 1,
      banco: 'BANCO ZETA',
      entrega: '15/2026',
      codigo: 'C1TRAM00000000000001',
      cliente: 'Cliente Uno',
      direccion: 'Calle 12 ,Comuna - Ciudad',
      contacto: 'Contacto Uno',
      // A Transferencia mark is not listed on a Primera Inscripción sheet.
      documentos: [
        'Placa Patente Unica 2 Latas',
        'fotocopia legalizada de D.I.',
        'Certificado DS 55/94 / Homologacion 2u. 4u.',
      ],
    });
    expect(p?.ppu).toMatch(/^BCDF12-/);
    expect(t).toMatchObject({
      codigo: 'PADRON01',
      cliente: 'COMPRADOR DOS',
      direccion: 'AVENIDA 5 DEPTO 3,OTRA COMUNA - OTRA CIUDAD',
      documentos: ['Pago de F23 TGR', 'Cesion de Derechos'],
    });
    expect(z).toMatchObject({ ppu: '', documentos: ['Cuponera'] });
    expect(m).toMatchObject({ cliente: '', direccion: '', documentos: [] });

    expect(llamadas(ctx, 'spLimpiaDespachoCorreo').map((c) => c.inputs)).toEqual([
      { MaestroID: 1 },
      { MaestroID: 2 },
    ]);
    expect(llamadas(ctx, 'spLimpiaDespachoCorreoDocumento').map((c) => c.inputs)).toEqual([
      { MaestroDocumentoID: 3 },
    ]);
  });

  it('lists the re-print page of the active client', async () => {
    const res = await request(ctx.app)
      .get('/api/despacho-correo/reimpresion?producto=T&ano=-1&ppu=bcdf12&page=2&pageSize=50')
      .set('Cookie', await conCliente(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      total: 130,
      page: 2,
      items: [{ id: 900, producto: 'Transferencia', ppu: 'BCDF12' }],
    });
    expect(llamadas(ctx, 'spListaImpresionDespachoCorreo').map((c) => c.inputs)).toEqual([
      {
        ClienteID: 2,
        TipoSolicitudID: 'T',
        AnoProceso: -1,
        PPU: 'BCDF12',
        Inicio: 51,
        Cantidad: 49,
      },
    ]);
    const sinCliente = await request(ctx.app)
      .get('/api/despacho-correo/reimpresion')
      .set('Cookie', await login(ctx));
    expect(sinCliente.status).toBe(409);
  });

  it('re-prints a sheet of the active client as the ASP, and 404 for another client', async () => {
    const cookie = await conCliente(ctx);
    const res = await request(ctx.app)
      .post('/api/despacho-correo/reimpresion/900')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect((res.body as { hojas: HojaDespacho[] }).hojas).toHaveLength(2);
    expect(llamadas(ctx, 'spLimpiaDespachoCorreo')).toHaveLength(1);
    expect(llamadas(ctx, 'spLimpiaDespachoCorreoDocumento')).toHaveLength(1);

    const ajeno = await request(ctx.app)
      .post('/api/despacho-correo/reimpresion/901')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(ajeno.status).toBe(404);
    expect(llamadas(ctx, 'spLimpiaDespachoCorreo')).toHaveLength(1);
  });

  it('rejects invalid filters', async () => {
    const cookie = await conCliente(ctx);
    for (const q of ['producto=X', 'ano=2000', "ppu=AB'--", 'page=1000&pageSize=50']) {
      const res = await request(ctx.app)
        .get(`/api/despacho-correo/reimpresion?${q}`)
        .set('Cookie', cookie);
      expect(res.status).toBe(400);
    }
  });
});
