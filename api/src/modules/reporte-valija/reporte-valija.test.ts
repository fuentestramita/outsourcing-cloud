import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { Valija } from './reporte-valija.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
};

const fila = {
  MaestroID: 900,
  FECHA: '15/12/2026',
  NROVALIJA: 4512,
  DE: 'TRAMITA',
  EJECUTIVO: 'Ejecutivo Uno',
  SUCURSAL: 'Sucursal Centro',
  NROOPERACION: '7788',
  PPU: 'BCDF12',
  NROPLACAS: 2,
  PRODUCTO: 'TAG / PLACAS',
  CORRELATIVOENTREGA: null,
};

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListadoValija_v2: () => [fila],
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

async function login(ctx: Ctx, usuario: string) {
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  return cookieOf(res);
}

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', await login(ctx, usuario))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

const llamadas = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spListadoValija_v2');

describe('reporte valija API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is for profiles 0 and 3 and needs an active client', async () => {
    expect((await request(ctx.app).get('/api/reporte-valija')).status).toBe(401);
    const perfil1 = await request(ctx.app)
      .get('/api/reporte-valija')
      .set('Cookie', await sesion(ctx, '22.222.222-2'));
    expect(perfil1.status).toBe(403);
    const sinCliente = await request(ctx.app)
      .get('/api/reporte-valija')
      .set('Cookie', await login(ctx, '33.333.333-3'));
    expect(sinCliente.status).toBe(409);
    expect(llamadas(ctx)).toHaveLength(0);
  });

  it('lists the active client rows as the ASP shows them', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-valija')
      .set('Cookie', await sesion(ctx, '33.333.333-3'));

    expect(res.status).toBe(200);
    expect((res.body as { items: Valija[] }).items).toEqual([
      {
        id: 900,
        fecha: '15/12/2026',
        nroValija: '4512',
        de: 'TRAMITA',
        ejecutivo: 'Ejecutivo Uno',
        sucursal: 'Sucursal Centro',
        nroOperacion: '7788',
        ppu: 'BCDF12',
        nroPlacas: '2',
        producto: 'TAG / PLACAS',
        correlativoEntrega: '',
      },
    ]);
    expect(llamadas(ctx).map((c) => c.inputs)).toEqual([{ ClienteID: 2 }]);
  });
});
