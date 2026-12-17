import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function setup(archivos = fakeArchivos(['zeta/pe13-2025.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    archivosClient: archivos.client,
  });
  return { app, archivos };
}

type Ctx = ReturnType<typeof setup>;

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

async function sesion(ctx: Ctx, usuario = '44.444.444-4') {
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', await login(ctx, usuario))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

describe('PDF Entrega API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('gives the link of the delivery PDF in the client folder (profile 4 too)', async () => {
    const res = await request(ctx.app)
      .get('/api/pdf-entrega')
      .query({ producto: 'P', nroEntrega: '13', ano: '2025' })
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      nombre: 'PE13-2025.pdf',
      enlace: { nombre: 'PE13-2025.pdf', ref: expect.any(String) as string },
    });
    expect(ctx.archivos.calls).toEqual([[{ carpeta: 'Zeta', nombre: 'PE13-2025.pdf' }]]);
  });

  it('answers the name without link when the file does not exist', async () => {
    const res = await request(ctx.app)
      .get('/api/pdf-entrega')
      .query({ producto: 'D', nroEntrega: '7', ano: '2024' })
      .set('Cookie', await sesion(ctx, '11.111.111-1'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ nombre: 'DE7-2024.pdf', enlace: null });
  });

  it('rejects wrong filters and a session without client', async () => {
    const cookie = await sesion(ctx);
    for (const query of [
      { producto: 'C', nroEntrega: '1', ano: '2025' },
      { producto: 'P', nroEntrega: '1a', ano: '2025' },
      { producto: 'P', nroEntrega: '1234567', ano: '2025' },
      { producto: 'P', nroEntrega: '1', ano: '-1' },
      { producto: 'P', nroEntrega: '1', ano: '2025', otro: 'x' },
    ]) {
      const res = await request(ctx.app).get('/api/pdf-entrega').query(query).set('Cookie', cookie);
      expect(res.status).toBe(400);
    }
    const sinCliente = await request(ctx.app)
      .get('/api/pdf-entrega')
      .query({ producto: 'P', nroEntrega: '1', ano: '2025' })
      .set('Cookie', await login(ctx, '11.111.111-1'));
    expect(sinCliente.status).toBe(409);
    expect(ctx.archivos.calls).toHaveLength(0);
  });
});
