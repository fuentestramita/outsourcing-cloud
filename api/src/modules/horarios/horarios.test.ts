import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { Horario } from './horarios.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
};

const filas = [
  {
    UserID: 5,
    UserName: '11.111.111-1 ',
    Nombre: 'Usuario Uno',
    HoraInicio: '08:30:00',
    HoraFin: '23:59:59',
    DiasSemana: '1111100',
  },
  {
    UserID: 7,
    UserName: '44.444.444-4',
    Nombre: 'Usuario Dos',
    HoraInicio: null,
    HoraFin: null,
    DiasSemana: null,
  },
];

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaHorariosUsuarios_v2: () => filas,
    spUpdateHorarios: () => [],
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

const guardados = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spUpdateHorarios');

const horario = {
  horaInicio: '09:00:00',
  horaFin: '18:30:00',
  dias: [true, false, true, false, true, false, false],
};

describe('horarios API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is for profile 0 only and needs no active client', async () => {
    expect((await request(ctx.app).get('/api/horarios')).status).toBe(401);
    const perfil3 = await login(ctx, '33.333.333-3');
    expect((await request(ctx.app).get('/api/horarios').set('Cookie', perfil3)).status).toBe(403);
    const put = await request(ctx.app)
      .put('/api/horarios/7')
      .set(CSRF)
      .set('Cookie', perfil3)
      .send(horario);
    expect(put.status).toBe(403);
    expect(guardados(ctx)).toHaveLength(0);
  });

  it('lists the enabled users with their days as booleans', async () => {
    const res = await request(ctx.app)
      .get('/api/horarios')
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    expect((res.body as { items: Horario[] }).items).toEqual([
      {
        id: 5,
        usuario: '11.111.111-1',
        nombre: 'Usuario Uno',
        horaInicio: '08:30:00',
        horaFin: '23:59:59',
        dias: [true, true, true, true, true, false, false],
      },
      {
        id: 7,
        usuario: '44.444.444-4',
        nombre: 'Usuario Dos',
        horaInicio: '',
        horaFin: '',
        dias: [false, false, false, false, false, false, false],
      },
    ]);
  });

  it('saves the schedule as spUpdateHorarios expects it', async () => {
    const res = await request(ctx.app)
      .put('/api/horarios/7')
      .set(CSRF)
      .set('Cookie', await login(ctx))
      .send(horario);

    expect(res.status).toBe(204);
    expect(guardados(ctx).map((c) => c.inputs)).toEqual([
      { UsuarioID: 7, HoraInicio: '09:00:00', HoraFin: '18:30:00', Dias: '1010100' },
    ]);
  });

  it('rejects unknown users and invalid data', async () => {
    const cookie = await login(ctx);
    const desconocido = await request(ctx.app)
      .put('/api/horarios/99')
      .set(CSRF)
      .set('Cookie', cookie)
      .send(horario);
    expect(desconocido.status).toBe(404);

    for (const body of [
      { ...horario, horaInicio: '24:00:00' },
      { ...horario, horaFin: "08:00'; --" },
      { ...horario, dias: [true] },
      { ...horario, extra: 1 },
    ]) {
      const res = await request(ctx.app)
        .put('/api/horarios/7')
        .set(CSRF)
        .set('Cookie', cookie)
        .send(body);
      expect(res.status).toBe(400);
    }
    expect(guardados(ctx)).toHaveLength(0);
  });
});
