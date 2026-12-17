import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function filaDatos(extra: Record<string, unknown> = {}) {
  return {
    DesdeTransferencia: false,
    MaestroID: 80,
    PPU: 'BCDF12',
    NroOperacion: 'OP1',
    Material: 'BANCO',
    NroSolicitudRNVM: 123456,
    FechaSolicitudRNVM: '05/03/2024',
    Oficina: 'SANTIAGO',
    EstadoRNVMID: 3,
    ObservacionID: 2,
    Comentario: 'Nota',
    URLPDF: 'BCDF12.pdf',
    EntregaAlzamiento: true,
    TieneInscripcionOriginal: false,
    AnotacionMeraTenencia: true,
    AnotacionProhibiciones: false,
    DeclaracionJurada: true,
    MandatoCiaSeguro: false,
    CopiaContratoLeasing: false,
    FechaRecepcionBanco: '04/03/2024',
    FechaIngresoRNVM: '06/03/2024',
    ObservacionesLimbo: '1',
    Folio: 99,
    EscrituraAlzamiento: true,
    Factura: false,
    ActaEntreagaVoluntaria: null,
    OrdenJudicial: false,
    ValorNotaria: 4330,
    ValorTramita: 0.15,
    ValorAlzamiento: 4330,
    PPUDV: '9',
    OficinaSolicitudMT: 'MAIPU',
    NroSolicitudMT: 777,
    FechaSolicitudMT: '07/03/2024',
    EstadoTransferencia: 'EN PROCESO',
    chkRut: false,
    chkEC: true,
    AnoFiltro: 2024,
    ...extra,
  };
}

function setup(archivos = fakeArchivos()) {
  const alzamientos = ['BCDF12'];
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spTraeDatosAlzamiento_v2: ({ PPU }) => {
      if (alzamientos.includes(String(PPU))) return [filaDatos({ PPU })];
      if (PPU === 'TRAN99') {
        return [
          filaDatos({
            PPU,
            DesdeTransferencia: true,
            MaestroID: -1,
            EstadoRNVMID: null,
            Comentario: null,
            URLPDF: null,
          }),
        ];
      }
      return [];
    },
    spInsertAlzamiento: ({ MaestroID, PPU }) => {
      alzamientos.push(String(PPU));
      return { output: { Status: MaestroID === -1 ? 81 : MaestroID } };
    },
    spDeleteTransferencia: ({ MaestroID }) => ({ output: { Status: MaestroID } }),
    spListaEstados: () => [{ EstadoID: 3, Estado: 'EN PROCESO' }],
    spObervacionesLimbo: () => [{ ObservacionLimboID: 1, Observacion: 'SIN TIMBRE' }],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Alzamiento' }],
    spListadoMonto: ({ TipoValor }) =>
      TipoValor === 'T' ? [{ Monto: '0,15' }, { Monto: '0,2' }] : [{ Monto: '4330' }],
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    archivosClient: archivos.client,
  });
  return { app, fake, archivos };
}

type Ctx = ReturnType<typeof setup>;
const CSRF = { 'X-Requested-With': 'tramita' };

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

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const datos = {
  anoFiltro: 2024,
  ppu: 'ghjk34',
  fechaSolicitudRnvm: '05/03/2024',
  observacionEntregaId: 1,
  observacionesLimbo: [1],
  valorTramita: '0,15',
  valorNotaria: '4330',
  valorAnotacion: '',
  nroSolicitudMt: '777',
  declaracionJurada: true,
};

describe('alzamiento API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('finds the Alzamiento of the client by plate', async () => {
    const res = await request(ctx.app)
      .get('/api/alzamiento/bcdf12')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      desdeTransferencia: false,
      productos: ['Alzamiento'],
      alzamiento: {
        id: 80,
        ppu: 'BCDF12',
        observacionEntregaId: 2,
        estadoTransferencia: 'EN PROCESO',
        valorTramita: '0,15',
        valorNotaria: '4330',
        nroSolicitudMt: '777',
        actaEntregaVoluntaria: false,
      },
    });
    expect(llamadas(ctx, 'spTraeDatosAlzamiento_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      PPU: 'BCDF12',
    });
  });

  it('without an Alzamiento, gives the data of the Transferencia as a new one', async () => {
    const res = await request(ctx.app)
      .get('/api/alzamiento/TRAN99')
      .set('Cookie', await sesion(ctx));

    expect(res.body).toMatchObject({
      desdeTransferencia: true,
      alzamiento: { id: null, ppu: 'TRAN99', estadoId: null, nroOperacion: 'OP1' },
    });
  });

  it('needs the permission', async () => {
    const res = await request(ctx.app)
      .get('/api/alzamiento/BCDF12')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('returns the lists of the form', async () => {
    const res = await request(ctx.app)
      .get('/api/alzamiento/catalogos')
      .set('Cookie', await sesion(ctx));

    expect(res.body).toMatchObject({
      estados: [{ id: 3, nombre: 'EN PROCESO' }],
      observacionesEntrega: [{ id: 1, texto: 'Alzamiento' }, {}, {}, {}],
      montos: { tramita: ['0,15', '0,2'], notaria: ['4330'], anotacion: ['4330'] },
    });
  });

  it('creates an Alzamiento with the amounts as numbers and empty values as null', async () => {
    const res = await request(ctx.app)
      .post('/api/alzamiento')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertAlzamiento')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      TipoSolicitudID: 'A',
      MaestroID: -1,
      PPU: 'GHJK34',
      EstadoRNVMID: -1,
      ObservacionID: 1,
      NroOperacion: null,
      FechaRecepcion: null,
      ValorTramita: 0.15,
      ValorNotaria: 4330,
      ValorAlzamiento: null,
      NroSolicitudMT: 777,
      PDF: 'GHJK34.pdf',
      DeclaracionJurada: true,
      Factura: false,
      cboAnoFiltro: 2024,
    });
  });

  it('rejects a new Alzamiento when the client already has that plate', async () => {
    const res = await request(ctx.app)
      .post('/api/alzamiento')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });

    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertAlzamiento')).toHaveLength(0);
  });

  it('creates one from the data of the Transferencia (it is not an Alzamiento yet)', async () => {
    const res = await request(ctx.app)
      .post('/api/alzamiento')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'TRAN99' });

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertAlzamiento')[0]?.inputs).toMatchObject({ MaestroID: -1 });
  });

  it('modifies and deletes the Alzamiento of the client', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put('/api/alzamiento/BCDF12')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'BCDF12' });
    const del = await request(ctx.app)
      .delete('/api/alzamiento/BCDF12')
      .set(CSRF)
      .set('Cookie', cookie);

    expect(put.status).toBe(200);
    expect(llamadas(ctx, 'spInsertAlzamiento')[0]?.inputs).toMatchObject({ MaestroID: 80 });
    expect(del.status).toBe(204);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 80,
    });
  });

  it('answers 404 for a plate without Alzamiento, also when it has a Transferencia', async () => {
    const del = await request(ctx.app)
      .delete('/api/alzamiento/TRAN99')
      .set(CSRF)
      .set('Cookie', await sesion(ctx));

    expect(del.status).toBe(404);
    expect(llamadas(ctx, 'spDeleteTransferencia')).toHaveLength(0);
  });

  it('validates the data', async () => {
    const res = await request(ctx.app)
      .post('/api/alzamiento')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({
        ...datos,
        observacionEntregaId: 9,
        valorTramita: 'abc',
        oficinaSolicitudMt: 'x'.repeat(21),
      });

    expect(res.status).toBe(400);
    const paths = (res.body.error.details as { path: string }[]).map((d) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'body.observacionEntregaId',
        'body.valorTramita',
        'body.oficinaSolicitudMt',
      ]),
    );
  });

  it('links the PDF "A<ppu>.pdf", or else "<ppu>.pdf", of the client folder', async () => {
    const ctx = setup(fakeArchivos(['zeta/bcdf12.pdf']));
    const res = await request(ctx.app)
      .get('/api/alzamiento/BCDF12/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.pdf).toMatchObject({ nombre: 'BCDF12.pdf' });
    expect(ctx.archivos.calls[0]).toEqual([
      { carpeta: 'Zeta', nombre: 'ABCDF12.pdf' },
      { carpeta: 'Zeta', nombre: 'BCDF12.pdf' },
    ]);
    const ajena = await request(ctx.app)
      .get('/api/alzamiento/TRAN99/archivos')
      .set('Cookie', await sesion(ctx));
    expect(ajena.status).toBe(404);
  });
});
