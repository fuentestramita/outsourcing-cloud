import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { ReporteGestion } from './reporte-gestion.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
};

const simple = (Mes: number, base: number) => ({
  Mes,
  SolicitadasPorBanco: base,
  Entregadas: base - 1,
  Aceptadas: null,
  Ingresadas: 2,
  Rechazadas: 1,
  Reparos: 0,
});

const transferencia = {
  Mes: 4,
  SolicitadasPorBancoTC: 10,
  SolicitadasPorBancoTB: null,
  EntregadasTC: 8,
  EntregadasTB: 3,
  AceptadasTC: 1,
  AceptadasTB: 2,
  IngresadasTC: 0,
  IngresadasTB: 0,
  RechazadasTC: 0,
  RechazadasTB: 1,
  ReparosTC: 0,
  ReparosTB: 0,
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
    spuSelInformeGestion: ({ TipoProducto }) => {
      // Unordered on purpose: the procedure has no ORDER BY.
      if (TipoProducto === 'P') return [simple(3, 20), simple(1, 10)];
      if (TipoProducto === 'T') return [transferencia];
      return [];
    },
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
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', cookieOf(login))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

const llamadas = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spuSelInformeGestion');

describe('reporte de gestión API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is only for profile 0, as home.asp', async () => {
    expect((await request(ctx.app).get('/api/reporte-gestion')).status).toBe(401);
    const perfil3 = await request(ctx.app)
      .get('/api/reporte-gestion')
      .set('Cookie', await sesion(ctx, '33.333.333-3'));
    expect(perfil3.status).toBe(403);
  });

  it('reads every product, sorts the months, adds the totals and skips empty products', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-gestion')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    const { secciones } = res.body as ReporteGestion;
    expect(secciones.map((s) => s.producto)).toEqual(['P', 'T']);
    const [primera, transf] = secciones;
    expect(primera?.meses.map((m) => m.mes)).toEqual([1, 3]);
    expect(primera?.meses[0]?.conteos).toEqual({
      solicitadas: 10,
      entregadas: 9,
      aceptadas: 0,
      ingresadas: 2,
      rechazadas: 1,
      reparos: 0,
    });
    expect(primera?.total).toEqual({
      solicitadas: 30,
      entregadas: 28,
      aceptadas: 0,
      ingresadas: 4,
      rechazadas: 2,
      reparos: 0,
    });
    // Transferencia: the month adds "A Cliente" (TC) and "A Banco" (TB).
    expect(transf?.meses[0]).toEqual({
      mes: 4,
      conteos: {
        solicitadas: 10,
        entregadas: 11,
        aceptadas: 3,
        ingresadas: 0,
        rechazadas: 1,
        reparos: 0,
      },
      detalle: {
        aBanco: {
          solicitadas: 0,
          entregadas: 3,
          aceptadas: 2,
          ingresadas: 0,
          rechazadas: 1,
          reparos: 0,
        },
        aCliente: {
          solicitadas: 10,
          entregadas: 8,
          aceptadas: 1,
          ingresadas: 0,
          rechazadas: 0,
          reparos: 0,
        },
      },
    });
    expect(llamadas(ctx).map((c) => c.inputs)).toEqual(
      ['P', 'M', 'T', 'A'].map((TipoProducto) => ({
        TipoProducto,
        ClienteID: 2,
        AnoProceso: new Date().getFullYear(),
        Mes: -1,
      })),
    );
  });

  it('passes one product, "todos" as -1 and the month', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-gestion')
      .query({ producto: 'A', ano: 'todos', mes: '6' })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ secciones: [] });
    expect(llamadas(ctx).map((c) => c.inputs)).toEqual([
      { TipoProducto: 'A', ClienteID: 2, AnoProceso: -1, Mes: 6 },
    ]);
  });

  it('rejects invalid filters', async () => {
    const cookie = await sesion(ctx);
    for (const query of [{ producto: 'R' }, { ano: '2001' }, { mes: '13' }]) {
      const res = await request(ctx.app)
        .get('/api/reporte-gestion')
        .query(query)
        .set('Cookie', cookie);
      expect(res.status, JSON.stringify(query)).toBe(400);
    }
    expect(llamadas(ctx)).toHaveLength(0);
  });
});
