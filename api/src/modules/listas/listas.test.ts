import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spCMBInsertMarcas: ({ valorNombre }) => ({
      output: { Status: valorNombre === 'FIAT' ? -100 : valorNombre === 'FALLA' ? -200 : 55 },
    }),
    spCMBInsertModelos: () => ({ output: { Status: 77 } }),
    spCMBInsertValorTramita: ({ valorMonto }) => ({ output: { Status: valorMonto } }),
    spCMBInsertValorNotaria: ({ valorMonto }) => ({
      output: { Status: valorMonto === '4330' ? '-100' : valorMonto },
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

const CSRF = { 'X-Requested-With': 'tramita' };

describe('listas API', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  async function agregar(lista: string, body: object, usuario = '11.111.111-1') {
    const login = await request(ctx.app)
      .post('/api/auth/login')
      .set(CSRF)
      .send({ usuario, clave: 'x' });
    const cookies = login.headers['set-cookie'] as unknown as string[];
    return request(ctx.app)
      .post(`/api/listas/${lista}`)
      .set(CSRF)
      .set('Cookie', cookies.map((c) => c.split(';')[0]).join('; '))
      .send(body);
  }
  const inserts = () => ctx.fake.calls.filter((c) => c.proc.startsWith('spCMBInsert'));

  it('adds an item and returns its ID', async () => {
    const res = await agregar('marcas', { valor: ' NUEVA ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ valor: '55' });
    expect(inserts()[0]?.inputs).toEqual({ valorNombre: 'NUEVA' });
  });

  it('answers 409 when it already exists, also for amounts', async () => {
    expect((await agregar('marcas', { valor: 'FIAT' })).status).toBe(409);
    expect((await agregar('valorNotaria', { valor: '4330' })).status).toBe(409);
  });

  it('does not take an error of the procedure as success', async () => {
    expect((await agregar('marcas', { valor: 'FALLA' })).status).toBe(500);
  });

  it('adds a model to its make, which is required', async () => {
    expect((await agregar('modelos', { valor: 'X1' })).status).toBe(400);
    const res = await agregar('modelos', { valor: 'X1', marcaId: 3 });
    expect(res.body).toEqual({ valor: '77' });
    expect(inserts()[0]?.inputs).toEqual({ Marcaid: 3, valorNombre: 'X1' });
  });

  it('only accepts numbers as amounts, and normalizes them', async () => {
    for (const valor of ['abc', '0.75', '-1', '1,', '1.000']) {
      expect((await agregar('valorTramita', { valor })).status).toBe(400);
    }
    expect((await agregar('valorNotaria', { valor: '1,5' })).status).toBe(400);
    expect(inserts()).toHaveLength(0);
    expect((await agregar('valorTramita', { valor: '00,750' })).body).toEqual({ valor: '0,75' });
  });

  it('rejects unknown lists, long texts and profiles without permission', async () => {
    expect((await agregar('Moneda', { valor: 'X' })).status).toBe(400);
    expect((await agregar('ciudades', { valor: 'X'.repeat(51) })).status).toBe(400);
    expect((await agregar('marcas', { valor: 'X' }, '44.444.444-4')).status).toBe(403);
    expect(inserts()).toHaveLength(0);
  });
});
