import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '99.999.999-9': { UserID: 99, Perfil: 2 },
};

const fila = {
  HistoricoCargaID: 501,
  TipoSolicitudID: 'T',
  TipoSolicitud: 'Transferencia',
  PPUCarga: 'BCDF12',
  FechaCarga: '14/03/2025 10:15:00',
  NroOperacion: '7788',
  NroFactura: 68947,
  CorrelativoCarga: 2,
  PPUEntrega: 'BCDF12',
  CorrelativoEntrega: 315,
  AnoCorrelativo: 2025,
  FechaEntrega: '20/03/2025',
  Total: 120,
};

const sinEntrega = {
  ...fila,
  HistoricoCargaID: 502,
  PPUCarga: null,
  NroFactura: null,
  CorrelativoCarga: null,
  PPUEntrega: null,
  CorrelativoEntrega: null,
  AnoCorrelativo: null,
  FechaEntrega: null,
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
    spListaHistoricoCarga_v2: () => [fila, sinEntrega],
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

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  if (login.status !== 200) return '';
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', cookieOf(login))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

const llamada = (ctx: Ctx) =>
  ctx.fake.calls.filter((c) => c.proc === 'spListaHistoricoCarga_v2').at(-1)?.inputs;

describe('historico de carga API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists one page of the current year with the delivery data', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app).get('/api/historico-carga').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 120, page: 1, pageSize: 50 });
    expect(res.body.items[0]).toEqual({
      id: 501,
      producto: 'T',
      productoNombre: 'Transferencia',
      fechaCarga: '14/03/2025 10:15:00',
      ppu: 'BCDF12-9',
      nroOperacion: '7788',
      nroFactura: '68947',
      correlativoCarga: 2,
      entrega: { ppu: 'BCDF12', numero: '315 / 2025', fecha: '20/03/2025' },
    });
    expect(res.body.items[1]).toMatchObject({ ppu: '', nroFactura: '', entrega: null });
    expect(llamada(ctx)).toEqual({
      ClienteID: 2,
      TipoSolicitudID: '',
      AnoProceso: new Date().getFullYear(),
      PPU: '',
      NroOperacion: '-1',
      NroFactura: '-1',
      FechaCarga: '',
      FechaCargaFin: '',
      CorrelativoCarga: -1,
      Pagina: 1,
      TamanoPagina: 50,
    });
  });

  it('passes the filters; without an end date the range is the start date', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .get('/api/historico-carga')
      .query({
        producto: 'T',
        ano: 2024,
        ppu: 'bcdf12',
        nroOperacion: '7788',
        nroFactura: '68947',
        correlativo: 2,
        desde: '01/03/2024',
        page: 3,
        pageSize: 25,
      })
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(llamada(ctx)).toMatchObject({
      TipoSolicitudID: 'T',
      AnoProceso: 2024,
      PPU: 'BCDF12',
      NroOperacion: '7788',
      NroFactura: '68947',
      CorrelativoCarga: 2,
      FechaCarga: '01/03/2024',
      FechaCargaFin: '01/03/2024',
      Pagina: 3,
      TamanoPagina: 25,
    });
  });

  it('rejects invalid filters with the field', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .get('/api/historico-carga')
      .query({ desde: '31/02/2025', correlativo: 7, nroFactura: '12a' })
      .set('Cookie', cookie);
    expect(res.status).toBe(400);
    const campos = (res.body.error.details as { path: string }[]).map((d) => d.path).sort();
    expect(campos).toEqual(['query.correlativo', 'query.desde', 'query.nroFactura']);

    const rango = await request(ctx.app)
      .get('/api/historico-carga')
      .query({ desde: '10/03/2025', hasta: '01/03/2025' })
      .set('Cookie', cookie);
    expect(rango.status).toBe(400);
    expect(rango.body.error.details[0].path).toBe('query.hasta');
  });

  it('lets profile 1 see it, as the ASP menu', async () => {
    const cookie = await sesion(ctx, '22.222.222-2');
    const res = await request(ctx.app).get('/api/historico-carga').set('Cookie', cookie);
    expect(res.status).toBe(200);
  });
});
