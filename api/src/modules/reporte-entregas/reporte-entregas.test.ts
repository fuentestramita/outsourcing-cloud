import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { PaginaEntregas } from './reporte-entregas.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
  '99.999.999-9': { UserID: 99, Perfil: 2 },
};

const fila = {
  MaestroID: 900,
  TipoSolicitudID: 'P',
  PPU: 'BCDF12',
  FechaRecepcionBanco: '05/03/2025',
  NroFactura: 68947,
  NroOperacion: '7788',
  FechaEntrega: '20/03/2025',
  CorrelativoEntrega: 315,
  AnoCorrelativo: 2025,
  Total: 61,
};

const sinCorrelativo = {
  ...fila,
  MaestroID: 901,
  NroFactura: null,
  FechaEntrega: null,
  CorrelativoEntrega: 0,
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
    spListaEntregas_v2: () => [fila, sinCorrelativo],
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

const llamadas = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spListaEntregas_v2');

describe('reporte de entregas API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('requires a session, an active client and a known profile', async () => {
    expect((await request(ctx.app).get('/api/reporte-entregas')).status).toBe(401);

    const sinCliente = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({ nroEntrega: '1' })
      .set('Cookie', await login(ctx));
    expect(sinCliente.status).toBe(409);

    const perfil2 = await request(ctx.app)
      .post('/api/auth/login')
      .set(CSRF)
      .send({ usuario: '99.999.999-9', clave: 'x' });
    expect(perfil2.status).not.toBe(200);
  });

  it('lists the deliveries of the active client as the ASP shows them', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({ nroEntrega: '315', page: '2', pageSize: '10' })
      .set('Cookie', await sesion(ctx, '44.444.444-4'));

    expect(res.status).toBe(200);
    const pagina = res.body as PaginaEntregas;
    expect(pagina).toMatchObject({ total: 61, page: 2, pageSize: 10 });
    expect(pagina.items).toEqual([
      {
        id: 900,
        numero: 11,
        correlativo: '315/2025',
        ppu: 'BCDF12-9',
        fechaRecepcion: '05/03/2025',
        fechaEntrega: '20/03/2025',
        nroFactura: '68947',
        nroOperacion: '7788',
      },
      expect.objectContaining({
        id: 901,
        numero: 12,
        correlativo: '',
        nroFactura: '',
        fechaEntrega: '',
      }),
    ]);
    expect(llamadas(ctx)[0]?.inputs).toEqual({
      ClienteID: 2,
      TipoSolicitudID: 'P',
      AnoProceso: new Date().getFullYear(),
      NroEntrega: 315,
      FechaEntrega: '',
      FechaRecepcion: '',
      Pagina: 2,
      TamanoPagina: 10,
    });
  });

  it('passes "todos" as -1 and the dates as typed', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({
        producto: 'T',
        ano: 'todos',
        fechaEntrega: '20/03/2025',
        fechaRecepcion: '05/03/2025',
      })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(llamadas(ctx)[0]?.inputs).toMatchObject({
      TipoSolicitudID: 'T',
      AnoProceso: -1,
      NroEntrega: -1,
      FechaEntrega: '20/03/2025',
      FechaRecepcion: '05/03/2025',
    });
  });

  it('rejects a search without delivery number nor dates, as the ASP', async () => {
    const cookie = await sesion(ctx);
    for (const query of [
      {},
      { ano: '2025' },
      { producto: 'M', nroEntrega: '1' },
      { nroEntrega: 'x' },
      { fechaEntrega: '31/02/2025' },
      { nroEntrega: '1', pageSize: '500' },
    ]) {
      const res = await request(ctx.app)
        .get('/api/reporte-entregas')
        .query(query)
        .set('Cookie', cookie);
      expect(res.status, JSON.stringify(query)).toBe(400);
    }
    expect(llamadas(ctx)).toHaveLength(0);
  });
});
