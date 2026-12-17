import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const fila = (n: number) => ({
  TipoSolicitudID: 'T',
  RUT: '12345678-5',
  RAZONSOCIAL: 'Persona de Prueba',
  DIRECCION: 'Calle Falsa ',
  NUMERO: '123',
  COMPLEMENTO: '',
  COMUNA: 'Comuna',
  CIUDAD: 'Ciudad',
  FECHAINGRESORNVM: new Date(2025, 2, 14),
  NROOPERACION: String(1000 + n),
  CONTACTO: null,
  TELEFONOCONTACTO: '221234567',
  EMAILCONTACTO: 'prueba@example.com',
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spTraeDireccionPorRut: () => Array.from({ length: 12 }, (_, i) => fila(i)),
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

const llamada = (ctx: Ctx) =>
  ctx.fake.calls.filter((c) => c.proc === 'spTraeDireccionPorRut').at(-1)?.inputs;

describe('direcciones API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('searches by RUT written with dots, without an active client, and pages', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .get('/api/direcciones')
      .query({ rut: '12.345.678-5', pageSize: 10, page: 2 })
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(llamada(ctx)).toEqual({ rut: '12345678-5', NroOperacion: '' });
    expect(res.body).toMatchObject({ total: 12, page: 2, pageSize: 10 });
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toEqual({
      producto: 'T',
      productoNombre: 'Transferencia',
      nroOperacion: '1010',
      rut: '12345678-5',
      razonSocial: 'Persona de Prueba',
      direccion: 'Calle Falsa',
      numero: '123',
      complemento: '',
      comuna: 'Comuna',
      ciudad: 'Ciudad',
      contacto: '',
      telefonoContacto: '221234567',
      emailContacto: 'prueba@example.com',
    });
  });

  it('searches by operation number; a lower case k is accepted', async () => {
    const cookie = await sesion(ctx);
    await request(ctx.app)
      .get('/api/direcciones')
      .query({ nroOperacion: 'A-77' })
      .set('Cookie', cookie)
      .expect(200);
    expect(llamada(ctx)).toEqual({ rut: '', NroOperacion: 'A-77' });

    await request(ctx.app)
      .get('/api/direcciones')
      .query({ rut: '8956722k' })
      .set('Cookie', cookie)
      .expect(200);
    expect(llamada(ctx)).toMatchObject({ rut: '8956722-K' });
  });

  it('requires a filter and valid values', async () => {
    const cookie = await sesion(ctx);
    const vacio = await request(ctx.app).get('/api/direcciones').set('Cookie', cookie);
    expect(vacio.status).toBe(400);
    expect(vacio.body.error.details[0].path).toBe('query.rut');

    const malos = await request(ctx.app)
      .get('/api/direcciones')
      .query({ rut: '12a', nroOperacion: "1' or 1=1" })
      .set('Cookie', cookie);
    expect(malos.status).toBe(400);
    expect(llamada(ctx)).toBeUndefined();
  });

  it('is for profiles 0, 1 and 3, not 4', async () => {
    const uno = await request(ctx.app)
      .get('/api/direcciones')
      .query({ nroOperacion: '1' })
      .set('Cookie', await sesion(ctx, '22.222.222-2'));
    expect(uno.status).toBe(200);

    const cuatro = await request(ctx.app)
      .get('/api/direcciones')
      .query({ nroOperacion: '1' })
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(cuatro.status).toBe(403);
  });
});
