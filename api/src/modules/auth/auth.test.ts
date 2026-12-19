import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { PERMISSIONS } from '../permissions/permissions.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { clave: string; row: Record<string, unknown> }> = {
  '11.111.111-1': {
    clave: 'secreta',
    row: {
      UserID: 5,
      password: 'secreta',
      UserName: '11.111.111-1',
      Nombre: 'Ana Pérez',
      Perfil: 0,
    },
  },
  '44.444.444-4': {
    clave: 'cuatro',
    row: { UserID: 44, password: 'cuatro', UserName: '44.444.444-4', Nombre: 'Cliente', Perfil: 4 },
  },
  '22.222.222-2': {
    clave: 'dos',
    row: { UserID: 22, password: 'dos', UserName: '22.222.222-2', Nombre: 'Raro', Perfil: 2 },
  },
};

function setup() {
  const schedule = { allowed: true };
  const hashes = new Map<number, { ClaveHash: string; IgnoraMayusculas: boolean }>();
  const fake = createFakeDb({
    spLogin_v2: ({ Usuario }) => {
      const user = users[String(Usuario)];
      if (!user) return [];
      return [
        {
          ...user.row,
          ClaveHash: null,
          IgnoraMayusculas: null,
          ...hashes.get(Number(user.row.UserID)),
          EnHorario: schedule.allowed,
        },
      ];
    },
    spGuardaClaveHash_v2: ({ UserID, ClaveHash, IgnoraMayusculas, SoloSiFalta }) => {
      if (SoloSiFalta && hashes.has(Number(UserID))) return { output: { Status: 0 } };
      hashes.set(Number(UserID), {
        ClaveHash: String(ClaveHash),
        IgnoraMayusculas: IgnoraMayusculas === true,
      });
      return { output: { Status: 1 } };
    },
    spLogin: ({ Usuario, Clave }) => {
      const user = users[String(Usuario)];
      return user && user.clave === Clave ? [user.row] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': schedule.allowed }],
    spListaClientes: () => [
      { ClienteID: 2, Cliente: 'Banco Zeta', URLBotonEntrada: 'images/z.gif', Activo: true },
      { ClienteID: 1, Cliente: 'Automotora Alfa', URLBotonEntrada: 'a.gif', Activo: 1 },
      { ClienteID: 3, Cliente: 'Inactivo SA', URLBotonEntrada: 'i.gif', Activo: false },
    ],
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
  });
  return { app, fake, schedule, hashes };
}

type Ctx = ReturnType<typeof setup>;

async function login(app: Ctx['app'], usuario = '11.111.111-1', clave = 'secreta') {
  return request(app).post('/api/auth/login').set(CSRF).send({ usuario, clave });
}

function sessionCookie(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((value) => value.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

describe('POST /api/auth/login', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('logs in, sets an httpOnly secure cookie and returns the user without the password', async () => {
    const res = await login(ctx.app);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      usuario: { id: 5, userName: '11.111.111-1', nombre: 'Ana Pérez', perfil: 0 },
      cliente: null,
      permisos: [...PERMISSIONS],
    });
    expect(JSON.stringify(res.body)).not.toContain('secreta');
    const cookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('passes the RUT written as 8.956.722-K and records the login trace with the client IP', async () => {
    await login(ctx.app, '11111111-1', 'secreta');

    const loginCall = ctx.fake.calls.find((call) => call.proc === 'spLogin');
    expect(loginCall?.inputs).toEqual({ Usuario: '11.111.111-1', Clave: 'secreta' });
    const trace = ctx.fake.calls.find((call) => call.proc === 'spInsertUserTrace');
    expect(trace?.inputs.UserID).toBe(5);
    expect(typeof trace?.inputs.Host).toBe('string');
  });

  it('answers wrong credentials with a generic 401 and no cookie', async () => {
    const res = await login(ctx.app, '11.111.111-1', 'mala');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Usuario o clave incorrectos',
    });
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(ctx.fake.calls.some((call) => call.proc === 'spInsertUserTrace')).toBe(false);
  });

  it('refuses a profile the API does not know, with the same message', async () => {
    const res = await login(ctx.app, '22.222.222-2', 'dos');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects a user name that is not a valid RUT before calling the database', async () => {
    for (const usuario of ["x' OR 1=1 --", '11.111.111-2']) {
      const res = await login(ctx.app, usuario, 'x');
      expect(res.status).toBe(400);
    }
    expect(ctx.fake.calls.some((call) => call.proc === 'spLogin')).toBe(false);
  });

  it('counts failures per user however the RUT is written', async () => {
    for (const usuario of [
      '11.111.111-1',
      '111111111',
      '11111111-1',
      '11.111.111-1',
      '111111111',
    ]) {
      await login(ctx.app, usuario, 'mala');
    }
    const res = await login(ctx.app, '11111111-1', 'secreta');
    expect(res.status).toBe(429);
  });

  it('validates the body', async () => {
    const res = await request(ctx.app).post('/api/auth/login').set(CSRF).send({ usuario: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual([
      'body.usuario',
      'body.clave',
    ]);
  });

  it('requires the CSRF header', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ usuario: '11.111.111-1', clave: 'secreta' });
    expect(res.status).toBe(403);
  });

  it('limits repeated failures for the same user', async () => {
    for (let i = 0; i < 5; i++) await login(ctx.app, '11.111.111-1', `mala${i}`);
    const res = await login(ctx.app, '11.111.111-1', 'secreta');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('password hashes', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  const textoPlano = () => ctx.fake.calls.filter((c) => c.proc === 'spLogin').length;
  const cambiar = (cookie: string, claveActual: string, claveNueva: string) =>
    request(ctx.app)
      .put('/api/auth/clave')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ claveActual, claveNueva });

  it('stores the hash at the first login and then uses only the hash, without case', async () => {
    expect((await login(ctx.app)).status).toBe(200);
    expect(ctx.hashes.get(5)?.ClaveHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(ctx.hashes.get(5)?.IgnoraMayusculas).toBe(true);

    expect((await login(ctx.app, '11.111.111-1', 'SecretA')).status).toBe(200);
    expect((await login(ctx.app, '11.111.111-1', 'otra')).status).toBe(401);
    expect(textoPlano()).toBe(1);
  });

  it('does not store a hash when the login fails', async () => {
    await login(ctx.app, '11.111.111-1', 'mala');
    await login(ctx.app, '33.333.333-3', 'secreta');
    expect(ctx.hashes.size).toBe(0);
  });

  it('applies the schedule to a user with a hash', async () => {
    await login(ctx.app);
    ctx.schedule.allowed = false;
    expect((await login(ctx.app)).status).toBe(401);
  });

  it('changes the password: the old one stops working, also the plain text one of Users', async () => {
    const cookie = sessionCookie(await login(ctx.app));
    expect((await cambiar(cookie, 'secreta', 'Nueva-clave-1')).status).toBe(204);
    expect(ctx.hashes.get(5)?.IgnoraMayusculas).toBe(false);

    expect((await login(ctx.app, '11.111.111-1', 'secreta')).status).toBe(401);
    expect((await login(ctx.app, '11.111.111-1', 'nueva-clave-1')).status).toBe(401);
    expect((await login(ctx.app, '11.111.111-1', 'Nueva-clave-1')).status).toBe(200);
  });

  it('refuses a wrong current password (limited), a short or equal new one, and no session', async () => {
    const cookie = sessionCookie(await login(ctx.app));
    const mala = await cambiar(cookie, 'mala', 'Nueva-clave-1');
    expect(mala.status).toBe(400);
    expect(mala.body.error.details[0].path).toBe('body.claveActual');
    const corta = await cambiar(cookie, 'secreta', 'corta');
    expect(corta.body.error.details[0].path).toBe('body.claveNueva');
    expect((await cambiar(cookie, 'misma-clave', 'misma-clave')).status).toBe(400);
    for (let i = 0; i < 2; i++) await cambiar(cookie, 'mala', 'Nueva-clave-1');
    expect((await cambiar(cookie, 'secreta', 'Nueva-clave-1')).status).toBe(429);
    expect((await cambiar('', 'secreta', 'Nueva-clave-1')).status).toBe(401);
  });
});

describe('authenticated session', () => {
  let ctx: Ctx;
  let cookie: string;
  beforeEach(async () => {
    ctx = setup();
    cookie = sessionCookie(await login(ctx.app));
  });

  it('GET /api/auth/me requires a session', async () => {
    const res = await request(ctx.app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/auth/me returns the user and checks the schedule', async () => {
    const res = await request(ctx.app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.usuario.id).toBe(5);
    expect(ctx.fake.calls.filter((call) => call.proc === 'spValidaHorario')).toHaveLength(1);
  });

  it('rejects a tampered token', async () => {
    const res = await request(ctx.app)
      .get('/api/auth/me')
      .set('Cookie', `${cookie.slice(0, -4)}AAAA`);
    expect(res.status).toBe(401);
  });

  it('closes the session when the user is outside their schedule', async () => {
    ctx.schedule.allowed = false;
    const res = await request(ctx.app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OUTSIDE_SCHEDULE');
    expect(String(res.headers['set-cookie'])).toMatch(/tramita_sesion=;/);
  });

  it('POST /api/auth/logout clears the cookie', async () => {
    const res = await request(ctx.app).post('/api/auth/logout').set(CSRF).set('Cookie', cookie);
    expect(res.status).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/tramita_sesion=;/);
  });

  it('GET /api/clientes lists only active clients, in the order of the procedure', async () => {
    const res = await request(ctx.app).get('/api/clientes').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([
      { id: 2, nombre: 'Banco Zeta', logo: 'z.gif' },
      { id: 1, nombre: 'Automotora Alfa', logo: 'a.gif' },
    ]);
  });

  it('PUT /api/auth/cliente stores an active client in the session', async () => {
    const res = await request(ctx.app)
      .put('/api/auth/cliente')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ clienteId: 2 });
    expect(res.status).toBe(200);
    expect(res.body.cliente).toEqual({ id: 2, nombre: 'Banco Zeta' });

    const me = await request(ctx.app).get('/api/auth/me').set('Cookie', sessionCookie(res));
    expect(me.body.cliente).toEqual({ id: 2, nombre: 'Banco Zeta' });
  });

  it('PUT /api/auth/cliente refuses inactive or unknown clients', async () => {
    for (const clienteId of [3, 99]) {
      const res = await request(ctx.app)
        .put('/api/auth/cliente')
        .set(CSRF)
        .set('Cookie', cookie)
        .send({ clienteId });
      expect(res.status).toBe(404);
    }
  });

  it('PUT /api/auth/cliente validates the id', async () => {
    const res = await request(ctx.app)
      .put('/api/auth/cliente')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ clienteId: '2; DROP' });
    expect(res.status).toBe(400);
  });
});
