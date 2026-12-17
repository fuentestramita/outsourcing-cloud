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
};

interface Fila {
  ContratoAnexoID: number;
  TipoSolicitudID: string;
  Descripcion: string;
  PDF: string;
  ClienteID: number;
}

function setup() {
  const tabla: Fila[] = [
    { ContratoAnexoID: 1, TipoSolicitudID: 'P', Descripcion: 'De Alfa', PDF: 'x', ClienteID: 1 },
    { ContratoAnexoID: 2, TipoSolicitudID: 'T', Descripcion: 'Marco', PDF: 'y', ClienteID: 2 },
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
    spu_SEL_ContratosAnexos: ({ TipoSolicitudID, ClienteID }) =>
      tabla.filter(
        (f) =>
          f.ClienteID === ClienteID &&
          (TipoSolicitudID === '' || f.TipoSolicitudID === TipoSolicitudID),
      ),
    spu_INS_ContratoAnexo: (i) => {
      const fila = {
        ContratoAnexoID: 50,
        TipoSolicitudID: String(i.TipoSolicitudID),
        Descripcion: String(i.Descripcion),
        PDF: String(i.PDF),
        ClienteID: Number(i.ClienteID),
      };
      tabla.push(fila);
      return { output: { Status: 50 } };
    },
    spu_DEL_ContratoAnexo: () => ({ output: { Status: null } }),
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

async function sesion(ctx: Ctx, usuario: string) {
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

describe('contratos API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists the contracts of the active client with their own procedure', async () => {
    const cookie = await sesion(ctx, '11.111.111-1');
    const res = await request(ctx.app).get('/api/contratos').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [
        { id: 2, producto: 'T', productoNombre: 'Transferencia', descripcion: 'Marco', pdf: 'y' },
      ],
      total: 1,
    });
  });

  it('creates with the CONTRATOANEXO PDF name and refuses other clients', async () => {
    const cookie = await sesion(ctx, '11.111.111-1');
    const creado = await request(ctx.app)
      .post('/api/contratos')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', descripcion: 'Anexo 1' });
    expect(creado.status).toBe(201);
    expect(creado.body.pdf).toBe('P2_CONTRATOANEXO_Anexo_1');
    expect(ctx.fake.calls.find((c) => c.proc === 'spu_INS_ContratoAnexo')?.inputs).toMatchObject({
      ContratoAnexoID: -1,
      ClienteID: 2,
    });

    const ajeno = await request(ctx.app).get('/api/contratos/1').set('Cookie', cookie);
    expect(ajeno.status).toBe(404);
    expect(ajeno.body.error.message).toBe('El contrato o anexo no existe');
  });

  it('lets profile 4 read but not delete', async () => {
    const cookie = await sesion(ctx, '44.444.444-4');
    expect((await request(ctx.app).get('/api/contratos/2').set('Cookie', cookie)).status).toBe(200);
    const borrar = await request(ctx.app)
      .delete('/api/contratos/2')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(borrar.status).toBe(403);
  });
});
