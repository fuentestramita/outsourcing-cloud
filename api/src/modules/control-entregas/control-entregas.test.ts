import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { ordenar } from './control-entregas.service.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const entregas = [
  { TipoSolicitudID: 'P', Mes: 3, Ano: 2025, CorrelativoEntrega: 12 },
  { TipoSolicitudID: 'T', Mes: 11, Ano: 2024, CorrelativoEntrega: 40 },
  { TipoSolicitudID: 'P', Mes: 3, Ano: 2025, CorrelativoEntrega: 13 },
  { TipoSolicitudID: 'A', Mes: null, Ano: null, CorrelativoEntrega: 2 },
].map((e) => ({ MaestroID: 0, Cliente: 'Zeta', ...e }));

function setup(archivos = fakeArchivos(['zeta/pe13-2025.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spu_SEL_ControlesEntregas: () => entregas,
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

function cookieOf(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

async function sesion(ctx: Ctx, usuario: string) {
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

describe('control de entregas API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists the deliveries of the active client, newest period first, paged', async () => {
    const cookie = await sesion(ctx, '44.444.444-4');
    const res = await request(ctx.app)
      .get('/api/control-entregas?pageSize=10')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(1);
    expect(res.body.items[0]).toEqual({
      producto: 'P',
      productoNombre: 'Primera Inscripción',
      mes: 3,
      ano: 2025,
      correlativo: 13,
      pdf: 'PE13-2025.pdf',
      enlacePdf: { nombre: 'PE13-2025.pdf', ref: expect.any(String) as string },
    });
    expect(res.body.items[1].enlacePdf).toBeNull();
    expect(res.body.items.at(-1).pdf).toBeNull();
    // One call per page, in the client's folder; the row without a date asks for nothing.
    expect(ctx.archivos.calls).toEqual([
      [
        { carpeta: 'Zeta', nombre: 'PE13-2025.pdf' },
        { carpeta: 'Zeta', nombre: 'PE12-2025.pdf' },
        { carpeta: 'Zeta', nombre: 'TE40-2024.pdf' },
      ],
    ]);
    expect(res.body.items.map((e: { correlativo: number }) => e.correlativo)).toEqual([
      13, 12, 40, 2,
    ]);
    expect(ctx.fake.calls.at(-1)?.inputs).toEqual({
      TipoSolicitudID: '',
      Mes: -1,
      Ano: -1,
      Correlativo: -1,
      CorrelativoFin: -1,
      ClienteID: 2,
    });
  });

  it('sends the filters like the ASP: a single number when only "desde" is given', async () => {
    const cookie = await sesion(ctx, '11.111.111-1');
    await request(ctx.app)
      .get('/api/control-entregas?producto=P&mes=3&ano=2025&desde=12')
      .set('Cookie', cookie)
      .expect(200);
    expect(ctx.fake.calls.at(-1)?.inputs).toMatchObject({
      TipoSolicitudID: 'P',
      Mes: 3,
      Ano: 2025,
      Correlativo: 12,
      CorrelativoFin: 12,
    });
  });

  it('pages on the server', async () => {
    const cookie = await sesion(ctx, '11.111.111-1');
    const res = await request(ctx.app)
      .get('/api/control-entregas?pageSize=10&page=2')
      .set('Cookie', cookie);
    expect(res.body).toMatchObject({ items: [], total: 4, page: 2 });
  });

  it('rejects an inverted range and unknown values', async () => {
    const cookie = await sesion(ctx, '11.111.111-1');
    const res = await request(ctx.app)
      .get('/api/control-entregas?desde=20&hasta=10')
      .set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.error.details).toContainEqual({
      path: 'query.hasta',
      message: 'Debe ser mayor o igual que el correlativo inicial',
    });
    for (const q of ['mes=13', 'producto=X', 'pageSize=1000', 'ano=1999', 'orden=Cliente']) {
      const malo = await request(ctx.app).get(`/api/control-entregas?${q}`).set('Cookie', cookie);
      expect(malo.status).toBe(400);
    }
  });

  it('is closed to profile 1 and without a session', async () => {
    const cookie = await sesion(ctx, '22.222.222-2');
    expect((await request(ctx.app).get('/api/control-entregas').set('Cookie', cookie)).status).toBe(
      403,
    );
    expect((await request(ctx.app).get('/api/control-entregas')).status).toBe(401);
  });
});

describe('ordenar', () => {
  const filas = entregas.map((e) => ({
    producto: e.TipoSolicitudID,
    mes: e.Mes,
    ano: e.Ano,
    correlativo: e.CorrelativoEntrega,
  }));

  it('sorts by product name and by number', () => {
    expect(ordenar(filas, 'producto', 'asc').map((f) => f.producto)).toEqual(['A', 'P', 'P', 'T']);
    expect(ordenar(filas, 'correlativo', 'asc').map((f) => f.correlativo)).toEqual([2, 12, 13, 40]);
  });
});
