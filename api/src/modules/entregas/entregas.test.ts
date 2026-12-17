import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const fila = {
  MaestroID: 10,
  PPU: 'BCDF12',
  NroPlacas: 2,
  NroOperacion: 'OP1',
  NroFactura: 555,
  NroSolicitud: 777,
  FechaRecepcion: '05/12/2026',
  Observacion: 'SIN OBSERVACION',
  TieneTAG: true,
  SolicitudBanco: null,
  ValorInscripcion: 1000,
  ValorTramita: 0.3,
  ValorNotaria: null,
  ValorTransferencia: 27540,
  ValorCAV: 840,
  ValorAlzamientoTransferencia: 3330,
  ValorDespachoCorreo: 0,
  ValorTAG: 1.5,
  FechaEntrega: null,
  ObservacionEntrega: null,
};

function setup(status = 0) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListadoEntrega_v2: ({ Correlativo }) =>
      Correlativo === null
        ? [fila, { ...fila, MaestroID: 11, PPU: null, ValorAlzamientoTransferencia: 0 }]
        : Correlativo === 46
          ? [{ ...fila, FechaEntrega: '17/12/2026', ObservacionEntrega: 'RECIBIDO' }]
          : [],
    spGetUltimoCorrelativo_v2: () => [{ UltimoCorrelativo: 45 }],
    spMarcaEntrega_v2: () => ({ rows: [], output: { Status: status } }),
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

const entregar = async (ctx: Ctx, cookie: string, producto: string, body: object) =>
  request(ctx.app).post(`/api/entregas/${producto}`).set(CSRF).set('Cookie', cookie).send(body);

describe('entregas API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is not for profile 4, needs an active client and a known product', async () => {
    const perfil4 = await login(ctx, '44.444.444-4');
    expect(
      (await request(ctx.app).get('/api/entregas/transferencia').set('Cookie', perfil4)).status,
    ).toBe(403);
    const sinCliente = await login(ctx);
    expect(
      (await request(ctx.app).get('/api/entregas/transferencia').set('Cookie', sinCliente)).status,
    ).toBe(409);
    const cookie = await conCliente(ctx);
    expect((await request(ctx.app).get('/api/entregas/mera').set('Cookie', cookie)).status).toBe(
      400,
    );
  });

  it('lists the pending rows as the Transferencia page shows them, with the last correlative', async () => {
    const res = await request(ctx.app)
      .get('/api/entregas/transferencia-banco')
      .set('Cookie', await conCliente(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ultimoCorrelativo: 45, ano: expect.any(Number) });
    expect(res.body.items[0]).toEqual({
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
      valorNotaria: 0,
      valorTransferencia: 27540,
      valorCav: 840,
      valorAlzamiento: 3330,
      valorDespachoCorreo: 0,
      valorTag: 1.5,
      observaciones: 'Transferencia/Alzamiento',
    });
    expect(res.body.items[1]).toMatchObject({ ppu: '', observaciones: 'Transferencia' });
    // Transferencia Banco lists the 'B' rows and takes the correlative of Transferencia, as the ASP.
    expect(llamadas(ctx, 'spListadoEntrega_v2')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      Producto: 'B',
      Correlativo: null,
    });
    expect(llamadas(ctx, 'spGetUltimoCorrelativo_v2')[0]?.inputs).toMatchObject({
      TipoDocumentoID: 'T',
      ClienteID: 2,
    });
  });

  it('shows the Observaciones of each screen and the plate of Reingreso without check digit', async () => {
    const cookie = await conCliente(ctx);
    const primera = await request(ctx.app)
      .get('/api/entregas/primera-inscripcion')
      .set('Cookie', cookie);
    expect(primera.body.items[0]).toMatchObject({
      ppu: 'BCDF12-9',
      observaciones: 'SIN OBSERVACION',
    });
    const reingreso = await request(ctx.app).get('/api/entregas/reingreso').set('Cookie', cookie);
    expect(reingreso.body.items[0]).toMatchObject({ ppu: 'BCDF12', observaciones: 'Reingreso' });
    expect(llamadas(ctx, 'spGetUltimoCorrelativo_v2').at(-1)?.inputs).toMatchObject({
      TipoDocumentoID: 'R',
    });
  });

  it('marks the rows of the active client with the correlative and the observations', async () => {
    const res = await entregar(ctx, await conCliente(ctx), 'primera-inscripcion', {
      ids: [10, 11, 10],
      correlativo: 46,
      observaciones: '  RECIBIDO  ',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ correlativo: 46, ano: expect.any(Number) });
    expect(llamadas(ctx, 'spMarcaEntrega_v2')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      Producto: 'P',
      MaestroIDs: '10,11',
      Correlativo: 46,
      Observaciones: 'RECIBIDO',
    });
  });

  it('rejects a correlative not above the last one under the field', async () => {
    ctx = setup(1);
    const res = await entregar(ctx, await conCliente(ctx), 'reingreso', {
      ids: [10],
      correlativo: 45,
      observaciones: '',
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CORRELATIVO_INVALIDO',
      details: [{ path: 'body.correlativo', message: 'El Correlativo debe ser mayor a 45' }],
    });
  });

  it('rejects rows that are no longer pending', async () => {
    ctx = setup(2);
    const res = await entregar(ctx, await conCliente(ctx), 'transferencia', {
      ids: [99],
      correlativo: 50,
      observaciones: '',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_PENDIENTES');
  });

  it('validates the request', async () => {
    const cookie = await conCliente(ctx);
    const sinFilas = await entregar(ctx, cookie, 'transferencia', {
      ids: [],
      correlativo: 50,
      observaciones: '',
    });
    expect(sinFilas.status).toBe(400);
    const largo = await entregar(ctx, cookie, 'transferencia', {
      ids: [1],
      correlativo: 50,
      observaciones: 'x'.repeat(801),
    });
    expect(largo.status).toBe(400);
    expect(llamadas(ctx, 'spMarcaEntrega_v2')).toHaveLength(0);
  });

  it('reads back a delivery to print it and answers 404 for an unknown one', async () => {
    const cookie = await conCliente(ctx);
    const res = await request(ctx.app)
      .get('/api/entregas/transferencia/2026/46')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      correlativo: 46,
      ano: 2026,
      fechaEntrega: '17/12/2026',
      observaciones: 'RECIBIDO',
      items: [{ id: 10, ppu: 'BCDF12-9' }],
    });
    expect(llamadas(ctx, 'spListadoEntrega_v2')[0]?.inputs).toMatchObject({
      Producto: 'T',
      Correlativo: 46,
      Ano: 2026,
    });
    expect(
      (await request(ctx.app).get('/api/entregas/transferencia/2026/47').set('Cookie', cookie))
        .status,
    ).toBe(404);
  });
});
