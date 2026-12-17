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

const registro = {
  MaestroID: 10,
  PPU: 'BCDF12',
  RutPropietarioActual: '1234567-8',
  TituloMeraTenenciaID: 1,
  CalidadMeraTenenciaID: 3,
  RutMeroTenedor: '9876543-2',
  RutSolicitante: null,
  TelefonoSolicitante: null,
  TipoDocumentoID: 2,
  NaturalezaDocumentoID: 1,
  NroDocumento: 4567,
  FechaDocumento: '20160315',
  LugarDocumento: 'Santiago',
  AutorizanteDocumento: 'Notario Uno',
  Tribunal: 'Juzgado',
  AnoCausa: 2015,
};

const LINEA =
  'BCDF12012345678010309876543200000000000000000214567         20160315' +
  'SANTIAGO                  NOTARIO UNO             JUZGADO                  2015\r\n';

function setup(status = 0) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListadoRegistroEnviar_v2: () => [
      { ...registro, EnviadoRegistro: null },
      { ...registro, MaestroID: 11, AnoCausa: null, EnviadoRegistro: true },
    ],
    spGetUltimoCorrelativo_v2: () => [{ UltimoCorrelativo: 41 }],
    spListadoRegistro_v2: () => [registro],
    spGeneraArchivoRegistro_v2: () => ({
      rows: status === 0 ? [registro] : [],
      output: { Status: status },
    }),
    spListadoRegistroCorrelativo_v2: ({ Correlativo }) =>
      Correlativo === 42 ? [{ ...registro, FechaEntrega: '20261201' }] : [],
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

describe('archivo registro API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is not for profile 4 and needs an active client', async () => {
    const perfil4 = await login(ctx, '44.444.444-4');
    expect(
      (await request(ctx.app).get('/api/archivo-registro').set('Cookie', perfil4)).status,
    ).toBe(403);
    const sinCliente = await login(ctx);
    expect(
      (await request(ctx.app).get('/api/archivo-registro').set('Cookie', sinCliente)).status,
    ).toBe(409);
  });

  it('lists the pending Mera Tenencia as the ASP shows them, with the last correlative', async () => {
    const res = await request(ctx.app)
      .get('/api/archivo-registro')
      .set('Cookie', await conCliente(ctx));

    expect(res.status).toBe(200);
    expect(res.body.ultimoCorrelativo).toBe(41);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toMatchObject({
      id: 10,
      enviado: false,
      tituloMeraTenencia: '01',
      calidadMeraTenencia: '03',
      lugarDocumento: 'SANTIAGO',
      autorizanteDocumento: 'NOTARIO UNO',
      tribunal: 'JUZGADO',
      anoCausa: '2015',
    });
    expect(res.body.items[0].ppu).toMatch(/^BCDF12-?\w$/);
    expect(res.body.items[1]).toMatchObject({ id: 11, enviado: true, anoCausa: '0000' });
    expect(llamadas(ctx, 'spListadoRegistroEnviar_v2')[0]?.inputs).toEqual({ ClienteID: 2 });
  });

  it('previews the file without marking anything', async () => {
    const res = await request(ctx.app)
      .post('/api/archivo-registro/vista-previa')
      .set(CSRF)
      .set('Cookie', await conCliente(ctx))
      .send({ ids: [10, 10, 12] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ lineas: 1, texto: LINEA });
    expect(llamadas(ctx, 'spListadoRegistro_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroIDs: '10,12',
    });
    expect(llamadas(ctx, 'spGeneraArchivoRegistro_v2')).toHaveLength(0);
  });

  it('generates the file with the client and correlative and the ASP name', async () => {
    const res = await request(ctx.app)
      .post('/api/archivo-registro/generar')
      .set(CSRF)
      .set('Cookie', await conCliente(ctx))
      .send({ ids: [10], correlativo: 42 });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="Registro2\d{8}\.txt"$/,
    );
    expect(res.text).toBe(LINEA);
    expect(llamadas(ctx, 'spGeneraArchivoRegistro_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroIDs: '10',
      Correlativo: 42,
    });
  });

  it('rejects a correlative that is not above the last one', async () => {
    ctx = setup(1);
    const res = await request(ctx.app)
      .post('/api/archivo-registro/generar')
      .set(CSRF)
      .set('Cookie', await conCliente(ctx))
      .send({ ids: [10], correlativo: 41 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('El Nro Correlativo debe ser mayor a 41');
  });

  it('answers 404 when none of the ids is the client’s', async () => {
    ctx = setup(2);
    const res = await request(ctx.app)
      .post('/api/archivo-registro/generar')
      .set(CSRF)
      .set('Cookie', await conCliente(ctx))
      .send({ ids: [99], correlativo: 42 });

    expect(res.status).toBe(404);
  });

  it('validates the body', async () => {
    const cookie = await conCliente(ctx);
    for (const body of [
      { ids: [] },
      { ids: [1], correlativo: 'x' },
      { ids: [-1], correlativo: 1 },
    ]) {
      const res = await request(ctx.app)
        .post('/api/archivo-registro/generar')
        .set(CSRF)
        .set('Cookie', cookie)
        .send(body);
      expect(res.status).toBe(400);
    }
    expect(llamadas(ctx, 'spGeneraArchivoRegistro_v2')).toHaveLength(0);
  });

  it('filters the table by the correlative of a send, without the pending ones', async () => {
    const cookie = await conCliente(ctx);
    const res = await request(ctx.app)
      .get('/api/archivo-registro?correlativo=42&ano=2026')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.ultimoCorrelativo).toBe(41);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ id: 10, enviado: true, tituloMeraTenencia: '01' });
    expect(llamadas(ctx, 'spListadoRegistroCorrelativo_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      Correlativo: 42,
      Ano: 2026,
    });
    expect(llamadas(ctx, 'spListadoRegistroEnviar_v2')).toHaveLength(0);

    const vacio = await request(ctx.app)
      .get('/api/archivo-registro?correlativo=7')
      .set('Cookie', cookie);
    expect(vacio.body.items).toEqual([]);
    expect(
      (await request(ctx.app).get('/api/archivo-registro?correlativo=x').set('Cookie', cookie))
        .status,
    ).toBe(400);
  });

  it('downloads a past send again by correlative, named with its send date', async () => {
    const cookie = await conCliente(ctx);
    const res = await request(ctx.app)
      .get('/api/archivo-registro/envios/42?ano=2026')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="Registro220261201.txt"');
    expect(res.text).toBe(LINEA);
    expect(llamadas(ctx, 'spListadoRegistroCorrelativo_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      Correlativo: 42,
      Ano: 2026,
    });

    const otro = await request(ctx.app)
      .get('/api/archivo-registro/envios/7?ano=2026')
      .set('Cookie', cookie);
    expect(otro.status).toBe(404);
  });
});
