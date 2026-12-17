import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
  '33.333.333-3': { UserID: 33, Perfil: 1 },
};

interface Fila {
  PropuestaID: number;
  TipoSolicitudID: string;
  Descripcion: string;
  PDF: string;
  ClienteID: number;
}

function setup() {
  let nextId = 100;
  const tabla: Fila[] = [
    { PropuestaID: 1, TipoSolicitudID: 'P', Descripcion: 'De Alfa', PDF: 'P1_x', ClienteID: 1 },
    { PropuestaID: 2, TipoSolicitudID: 'T', Descripcion: 'De Zeta', PDF: 'T2_x', ClienteID: 2 },
    { PropuestaID: 3, TipoSolicitudID: 'P', Descripcion: 'Otra Zeta', PDF: 'P2_y', ClienteID: 2 },
  ];
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [
      { ClienteID: 1, Cliente: 'Alfa', URLBotonEntrada: null, Activo: true },
      { ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true },
    ],
    spu_SEL_PropuestasServicios: ({ TipoSolicitudID, ClienteID }) =>
      tabla.filter(
        (f) =>
          f.ClienteID === ClienteID &&
          (TipoSolicitudID === '' || f.TipoSolicitudID === TipoSolicitudID),
      ),
    spu_INS_Propuesta: (i) => {
      if (i.PropuestaID === -1) {
        const fila = {
          PropuestaID: nextId++,
          TipoSolicitudID: String(i.TipoSolicitudID),
          Descripcion: String(i.Descripcion),
          PDF: String(i.PDF),
          ClienteID: Number(i.ClienteID),
        };
        tabla.push(fila);
        return { output: { Status: fila.PropuestaID } };
      }
      const fila = tabla.find((f) => f.PropuestaID === i.PropuestaID);
      if (fila) {
        fila.TipoSolicitudID = String(i.TipoSolicitudID);
        fila.Descripcion = String(i.Descripcion);
        fila.PDF = String(i.PDF);
      }
      return { output: { Status: i.PropuestaID } };
    },
    spu_DEL_Propuesta: ({ PropuestaID }) => {
      const index = tabla.findIndex((f) => f.PropuestaID === PropuestaID);
      if (index >= 0) tabla.splice(index, 1);
      return { output: { Status: null } };
    },
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
  });
  return { app, fake, tabla };
}

type Ctx = ReturnType<typeof setup>;

function cookieOf(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

async function sesion(ctx: Ctx, usuario: string, clienteId: number | null = 2) {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  let cookie = cookieOf(login);
  if (clienteId !== null) {
    const res = await request(ctx.app)
      .put('/api/auth/cliente')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ clienteId });
    cookie = cookieOf(res);
  }
  return cookie;
}

describe('propuestas API', () => {
  let ctx: Ctx;
  let admin: string;
  beforeEach(async () => {
    ctx = setup();
    admin = await sesion(ctx, '11.111.111-1');
  });

  it('requires a session', async () => {
    const res = await request(ctx.app).get('/api/propuestas');
    expect(res.status).toBe(401);
  });

  it('requires an active client', async () => {
    const cookie = await sesion(ctx, '11.111.111-1', null);
    const res = await request(ctx.app).get('/api/propuestas').set('Cookie', cookie);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CLIENTE_REQUERIDO');
  });

  it('lists only the proposals of the active client, with a product filter', async () => {
    const res = await request(ctx.app).get('/api/propuestas').set('Cookie', admin);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((p: { id: number }) => p.id)).toEqual([2, 3]);

    const filtrado = await request(ctx.app).get('/api/propuestas?producto=P').set('Cookie', admin);
    expect(filtrado.body.items).toEqual([
      {
        id: 3,
        producto: 'P',
        productoNombre: 'Primera Inscripción',
        descripcion: 'Otra Zeta',
        pdf: 'P2_y',
      },
    ]);
  });

  it('rejects an unknown product filter', async () => {
    const res = await request(ctx.app).get('/api/propuestas?producto=Z').set('Cookie', admin);
    expect(res.status).toBe(400);
  });

  it('answers 404 for a proposal of another client, without touching it', async () => {
    for (const req of [
      request(ctx.app).get('/api/propuestas/1'),
      request(ctx.app).put('/api/propuestas/1').set(CSRF).send({ producto: 'P', descripcion: 'x' }),
      request(ctx.app).delete('/api/propuestas/1').set(CSRF),
    ]) {
      const res = await req.set('Cookie', admin);
      expect(res.status).toBe(404);
    }
    expect(ctx.tabla.find((f) => f.PropuestaID === 1)?.Descripcion).toBe('De Alfa');
    expect(
      ctx.fake.calls.some(
        (c) => c.proc !== 'spu_SEL_PropuestasServicios' && c.proc.startsWith('spu_'),
      ),
    ).toBe(false);
  });

  it('creates, modifies and deletes a proposal of the active client', async () => {
    const creada = await request(ctx.app)
      .post('/api/propuestas')
      .set(CSRF)
      .set('Cookie', admin)
      .send({ producto: 'A', descripcion: '  Alzamiento express ', clienteId: 1 });
    expect(creada.status).toBe(201);
    expect(creada.body).toEqual({
      id: 100,
      producto: 'A',
      productoNombre: 'Alzamiento',
      descripcion: 'Alzamiento express',
      pdf: 'A2_PROPUESTAS_Alzamiento_express',
    });
    // The client comes from the session, never from the body.
    expect(ctx.tabla.find((f) => f.PropuestaID === 100)?.ClienteID).toBe(2);

    const modificada = await request(ctx.app)
      .put('/api/propuestas/100')
      .set(CSRF)
      .set('Cookie', admin)
      .send({ producto: 'R', descripcion: 'Reingreso' });
    expect(modificada.status).toBe(200);
    expect(modificada.body.pdf).toBe('R2_PROPUESTAS_Reingreso');

    const eliminada = await request(ctx.app)
      .delete('/api/propuestas/100')
      .set(CSRF)
      .set('Cookie', admin);
    expect(eliminada.status).toBe(204);
    const despues = await request(ctx.app).get('/api/propuestas/100').set('Cookie', admin);
    expect(despues.status).toBe(404);
  });

  it('validates the data under each field', async () => {
    const res = await request(ctx.app)
      .post('/api/propuestas')
      .set(CSRF)
      .set('Cookie', admin)
      .send({ producto: 'Z', descripcion: 'x'.repeat(129) });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual([
      'body.producto',
      'body.descripcion',
    ]);
  });

  it('rejects an invalid id', async () => {
    const res = await request(ctx.app).get('/api/propuestas/abc').set('Cookie', admin);
    expect(res.status).toBe(400);
  });

  it('lets profile 4 read but not write', async () => {
    const cookie = await sesion(ctx, '44.444.444-4');
    expect((await request(ctx.app).get('/api/propuestas/2').set('Cookie', cookie)).status).toBe(
      200,
    );
    const crear = await request(ctx.app)
      .post('/api/propuestas')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', descripcion: 'x' });
    expect(crear.status).toBe(403);
    const borrar = await request(ctx.app)
      .delete('/api/propuestas/2')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(borrar.status).toBe(403);
    expect(ctx.tabla).toHaveLength(3);
  });

  it('gives no access to profile 1', async () => {
    const cookie = await sesion(ctx, '33.333.333-3');
    const res = await request(ctx.app).get('/api/propuestas').set('Cookie', cookie);
    expect(res.status).toBe(403);
  });
});
