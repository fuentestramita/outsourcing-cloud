import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { mesActual } from './reporte-digitacion.schemas.js';
import type { PaginaDigitacion } from './reporte-digitacion.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
};

const fila = (i: number) => ({
  Nombre: `Usuario ${String(i)}`,
  Formulario: 'Maestro',
  Fecha: '03/02/2025',
  Horas: i === 1 ? 1 : 0,
  Minutos: i === 1 ? 5 : null,
  Hora: '09:15:00',
  HostName: i === 1 ? 'PC-01' : null,
  Total: 12,
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    // Pages in SQL, as spListaDiasDigitacion_v2.
    spListaDiasDigitacion_v2: ({ Pagina, TamanoPagina }) => {
      const desde = (Number(Pagina) - 1) * Number(TamanoPagina);
      return Array.from({ length: 12 }, (_, i) => fila(i + 1)).slice(
        desde,
        desde + Number(TamanoPagina),
      );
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

const llamadas = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spListaDiasDigitacion_v2');

describe('reporte de digitación API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is only for profile 0, as home.asp', async () => {
    expect((await request(ctx.app).get('/api/reporte-digitacion')).status).toBe(401);
    const perfil3 = await request(ctx.app)
      .get('/api/reporte-digitacion')
      .set('Cookie', await login(ctx, '33.333.333-3'));
    expect(perfil3.status).toBe(403);
  });

  it('does not need an active client and defaults to the current month', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-digitacion')
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    const { fechaInicio, fechaFin } = mesActual();
    expect(llamadas(ctx).map((c) => c.inputs)).toEqual([
      { FechaInicio: fechaInicio, FechaFin: fechaFin, Pagina: 1, TamanoPagina: 50 },
    ]);
  });

  it('pages the rows and formats them as the ASP', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-digitacion')
      .query({ fechaInicio: '01/02/2025', fechaFin: '28/02/2025', page: '2', pageSize: '10' })
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    const body = res.body as PaginaDigitacion;
    expect(body.total).toBe(12);
    expect(body.items.map((i) => i.numero)).toEqual([11, 12]);
    expect(body.items[0]).toEqual({
      numero: 11,
      usuario: 'Usuario 11',
      formulario: 'Maestro',
      tiempo: '00:00',
      inicio: '03/02/2025 09:15:00',
      equipo: '',
    });

    const primera = await request(ctx.app)
      .get('/api/reporte-digitacion')
      .query({ fechaInicio: '01/02/2025', fechaFin: '28/02/2025', pageSize: '10' })
      .set('Cookie', await login(ctx));
    expect((primera.body as PaginaDigitacion).items[0]).toMatchObject({
      tiempo: '01:05',
      equipo: 'PC-01',
    });
  });

  it('rejects invalid dates', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-digitacion')
      .query({ fechaInicio: '31/02/2025' })
      .set('Cookie', await login(ctx));
    expect(res.status).toBe(400);
    expect(llamadas(ctx)).toHaveLength(0);
  });

  it('defaults to the whole month, February included', () => {
    expect(mesActual(new Date(2024, 1, 10))).toEqual({
      fechaInicio: '01/02/2024',
      fechaFin: '29/02/2024',
    });
  });
});
