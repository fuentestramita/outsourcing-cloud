import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { ForbiddenError } from '../../shared/errors.js';
import { createFakeDb } from '../../test/fake-db.js';
import { createDigitacionRepository } from './digitacion.repository.js';
import { createDigitacionService } from './digitacion.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
};

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spDigitacion: ({ DigitacionID }) => ({
      output: { Status: DigitacionID === -1 ? 7001 : DigitacionID },
    }),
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

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  const header = login.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

const llamadas = (ctx: Ctx) =>
  ctx.fake.calls.filter((c) => c.proc === 'spDigitacion').map((c) => c.inputs);

async function iniciar(ctx: Ctx, cookie: string) {
  return request(ctx.app)
    .post('/api/digitacion')
    .set(CSRF)
    .set('Cookie', cookie)
    .send({ pantalla: 'historicoCarga' });
}

describe('digitacion API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('records the start with the ASP screen name and then the end of the same row', async () => {
    const cookie = await sesion(ctx);
    const inicio = await iniciar(ctx, cookie);

    expect(inicio.status).toBe(201);
    const registro = String(inicio.body.registro);
    expect(registro).toMatch(/^7001\.0\./);
    expect(llamadas(ctx)[0]).toMatchObject({
      DigitacionID: -1,
      UserID: 5,
      Formulario: 'Histórico de Carga',
    });

    const fin = await request(ctx.app)
      .post('/api/digitacion/fin')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ registro });
    expect(fin.status).toBe(204);
    expect(llamadas(ctx)[1]).toMatchObject({
      DigitacionID: 7001,
      UserID: 5,
      Formulario: 'Histórico de Carga',
    });
  });

  it('refuses to close a row of another user or a tampered one', async () => {
    const registro = String((await iniciar(ctx, await sesion(ctx))).body.registro);
    const otro = await sesion(ctx, '22.222.222-2');

    const ajeno = await request(ctx.app)
      .post('/api/digitacion/fin')
      .set(CSRF)
      .set('Cookie', otro)
      .send({ registro });
    expect(ajeno.status).toBe(404);

    const alterado = await request(ctx.app)
      .post('/api/digitacion/fin')
      .set(CSRF)
      .set('Cookie', otro)
      .send({ registro: registro.replace(/^7001/, '7002') });
    expect(alterado.status).toBe(404);
    expect(llamadas(ctx)).toHaveLength(1);
  });

  it('rejects unknown screens and screens the profile cannot see', async () => {
    const cookie = await sesion(ctx);
    const desconocida = await request(ctx.app)
      .post('/api/digitacion')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ pantalla: 'otra' });
    expect(desconocida.status).toBe(400);

    const service = createDigitacionService(createDigitacionRepository(ctx.fake.executor), 's');
    const user = { id: 99, userName: 'x', nombre: 'x', perfil: 2 };
    await expect(service.iniciar({ user, host: '' }, 'historicoCarga')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(llamadas(ctx)).toHaveLength(0);
  });

  it('requires a session', async () => {
    const res = await request(ctx.app)
      .post('/api/digitacion')
      .set(CSRF)
      .send({ pantalla: 'historicoCarga' });
    expect(res.status).toBe(401);
  });
});
