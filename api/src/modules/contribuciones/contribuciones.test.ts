import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { CAMPOS } from './contribuciones.schemas.js';
import type { PaginaContribuciones } from './contribuciones.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const vacios = Object.fromEntries(CAMPOS.map((c) => [c.columna, null]));

const fila = (id: number) => ({
  ...vacios,
  ID: id,
  Rol: '123',
  SubRol: '45',
  Comuna: 'COMUNA UNO',
  Region: 13,
  ComunaTeso: 15108,
  Cuota: 2,
  Revisado: 'R',
  Cod91APagar: '1500',
  Observaciones: 'revisar ',
  Total: 3,
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaContribuciones_v2: () => [fila(10), fila(11)],
    spActualizaContribucion: () => [],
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

async function login(ctx: Ctx, usuario = '11.111.111-1') {
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const camposVacios = Object.fromEntries(CAMPOS.map((c) => [c.clave, '']));

describe('contribuciones API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is for profiles 0, 1 and 3 and needs no active client', async () => {
    expect((await request(ctx.app).get('/api/contribuciones')).status).toBe(401);
    const perfil4 = await login(ctx, '44.444.444-4');
    expect((await request(ctx.app).get('/api/contribuciones').set('Cookie', perfil4)).status).toBe(
      403,
    );
    const perfil1 = await login(ctx, '22.222.222-2');
    expect((await request(ctx.app).get('/api/contribuciones').set('Cookie', perfil1)).status).toBe(
      200,
    );
  });

  it('lists one page of the year and load type', async () => {
    const res = await request(ctx.app)
      .get('/api/contribuciones?ano=2014&tipo=anual&page=2&pageSize=50')
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    const body = res.body as PaginaContribuciones;
    expect(body.total).toBe(3);
    expect(body.page).toBe(2);
    expect(body.items[0]).toEqual({
      id: 10,
      revisado: 'R',
      region: '13',
      comuna: 'COMUNA UNO',
      comunaId: '15108',
      cuota: '2',
      rol: '123',
      subRol: '45',
      campos: { ...camposVacios, cod91APagar: '1500', observaciones: 'revisar' },
    });
    expect(llamadas(ctx, 'spListaContribuciones_v2').map((c) => c.inputs)).toEqual([
      { Ano: 2014, TipoCarga: 'A', Pagina: 2, TamanoPagina: 50 },
    ]);
  });

  it('defaults to the current year and CUOTA, as the ASP', async () => {
    await request(ctx.app)
      .get('/api/contribuciones')
      .set('Cookie', await login(ctx));
    expect(llamadas(ctx, 'spListaContribuciones_v2').map((c) => c.inputs)).toEqual([
      { Ano: new Date().getFullYear(), TipoCarga: '', Pagina: 1, TamanoPagina: 50 },
    ]);
  });

  it('saves each row with empty codes as NULL and an empty note as empty text', async () => {
    const res = await request(ctx.app)
      .put('/api/contribuciones')
      .set(CSRF)
      .set('Cookie', await login(ctx, '22.222.222-2'))
      .send({ filas: [{ id: 10, ...camposVacios, cod91: ' 2300 ', cod94: '15' }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ guardadas: 1 });
    expect(llamadas(ctx, 'spActualizaContribucion').map((c) => c.inputs)).toEqual([
      { ID: 10, ...vacios, cod91: '2300', Cod94: '15', Observaciones: '' },
    ]);
  });

  it('rejects invalid rows and profile 4', async () => {
    const cookie = await login(ctx);
    for (const body of [
      { filas: [] },
      { filas: [{ id: 10, ...camposVacios, cod91: 'x'.repeat(51) }] },
      { filas: [{ id: 10, cod91: '1' }] },
      { filas: [{ id: 10, ...camposVacios, Revisado: 'R' }] },
    ]) {
      const res = await request(ctx.app)
        .put('/api/contribuciones')
        .set(CSRF)
        .set('Cookie', cookie)
        .send(body);
      expect(res.status).toBe(400);
    }
    const perfil4 = await request(ctx.app)
      .put('/api/contribuciones')
      .set(CSRF)
      .set('Cookie', await login(ctx, '44.444.444-4'))
      .send({ filas: [{ id: 10, ...camposVacios }] });
    expect(perfil4.status).toBe(403);
    expect(llamadas(ctx, 'spActualizaContribucion')).toHaveLength(0);
  });
});
