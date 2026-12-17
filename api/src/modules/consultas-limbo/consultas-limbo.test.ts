import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { mesDe } from './consultas-limbo.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const consulta = (fecha: string, resultados: number) => ({
  Nombre: 'Banco Zeta ',
  NombreUsuario: 'usuario.limbo',
  Fecha: fecha,
  Resultados: resultados,
  Consulta: 'texto de la consulta',
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    // Unordered, as the procedure returns them.
    spListaConsultasCliente: () => [
      consulta('05/03/2025 09:00:00', 3),
      consulta('28/02/2025 18:30:00', 1),
      consulta('05/03/2025 17:45:10', 1200),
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

async function sesion(ctx: Ctx, usuario = '11.111.111-1', conCliente = true) {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  if (!conCliente) return cookieOf(login);
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', cookieOf(login))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

const llamada = (ctx: Ctx) =>
  ctx.fake.calls.filter((c) => c.proc === 'spListaConsultasCliente').at(-1)?.inputs;

describe('consultas Limbo API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists the current month of the active client, newest first', async () => {
    const res = await request(ctx.app)
      .get('/api/consultas-limbo')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    const mes = mesDe(new Date());
    expect(llamada(ctx)).toEqual({
      ClienteID: 2,
      FechaInicio: mes.desde,
      FechaTermino: mes.hasta,
    });
    expect(res.body).toMatchObject({ total: 3, page: 1, pageSize: 50, ...mes });
    expect(res.body.items.map((i: { fecha: string }) => i.fecha)).toEqual([
      '05/03/2025 17:45:10',
      '05/03/2025 09:00:00',
      '28/02/2025 18:30:00',
    ]);
    expect(res.body.items[0]).toEqual({
      cliente: 'Banco Zeta',
      usuario: 'usuario.limbo',
      fecha: '05/03/2025 17:45:10',
      resultados: 1200,
    });
  });

  it('passes the dates and validates them', async () => {
    const cookie = await sesion(ctx);
    await request(ctx.app)
      .get('/api/consultas-limbo')
      .query({ desde: '01/02/2025', hasta: '31/03/2025' })
      .set('Cookie', cookie)
      .expect(200);
    expect(llamada(ctx)).toMatchObject({ FechaInicio: '01/02/2025', FechaTermino: '31/03/2025' });

    const malas = await request(ctx.app)
      .get('/api/consultas-limbo')
      .query({ desde: '31/02/2025', hasta: '01/01/2025' })
      .set('Cookie', cookie);
    expect(malas.status).toBe(400);

    const rango = await request(ctx.app)
      .get('/api/consultas-limbo')
      .query({ desde: '10/03/2025', hasta: '01/03/2025' })
      .set('Cookie', cookie);
    expect(rango.status).toBe(400);
    expect(rango.body.error.details[0].path).toBe('query.hasta');
  });

  it('needs an active client and is for profiles 0, 1 and 3', async () => {
    const sinCliente = await request(ctx.app)
      .get('/api/consultas-limbo')
      .set('Cookie', await sesion(ctx, '11.111.111-1', false));
    expect(sinCliente.status).toBe(409);

    const uno = await request(ctx.app)
      .get('/api/consultas-limbo')
      .set('Cookie', await sesion(ctx, '22.222.222-2'));
    expect(uno.status).toBe(200);

    const cuatro = await request(ctx.app)
      .get('/api/consultas-limbo')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(cuatro.status).toBe(403);
  });

  it('computes the month range', () => {
    expect(mesDe(new Date(2024, 1, 15))).toEqual({ desde: '01/02/2024', hasta: '29/02/2024' });
    expect(mesDe(new Date(2025, 11, 31))).toEqual({ desde: '01/12/2025', hasta: '31/12/2025' });
  });
});
