import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { excelDePrueba } from './excel-prueba.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const TITULOS = ['PPU', 'Operación', 'Factura', 'Rut', 'DV', 'Nombre', 'Fecha Recepción'];
// Alzamiento file: rows 2 and 4 are new, row 3 is a duplicate, row 5 has no PPU.
const ALZAMIENTO = excelDePrueba([
  TITULOS,
  ['AAAA11', 'OP1', null, null, null, null, '01/02/2016'],
  ['BBBB22', 'OP2', null, null, null, null, '01/02/2016'],
  ['CCCC33', 'OP3', null, null, null, null, '01/02/2016'],
  [null, 'OP4', null, null, null, null, null],
]);

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spCargaBancoAlzamiento: ({ PPU, MaestroID }) => ({
      output: { Status: PPU === 'BBBB22' && MaestroID === -1 ? -100 : 900 },
    }),
    spCargaPRETT: () => ({ output: { Status: -100 } }),
    spInsertCargaMeraTenencia: () => ({ output: { Status: 901 } }),
    sp_HistoricoCarga: () => ({ output: { status: 0 } }),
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

async function login(ctx: Ctx, usuario = '11.111.111-1') {
  return cookieOf(
    await request(ctx.app).post('/api/auth/login').set(CSRF).send({ usuario, clave: 'x' }),
  );
}

async function conCliente(ctx: Ctx, usuario = '11.111.111-1') {
  return cookieOf(
    await request(ctx.app)
      .put('/api/auth/cliente')
      .set(CSRF)
      .set('Cookie', await login(ctx, usuario))
      .send({ clienteId: 2 }),
  );
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

function subir(
  ctx: Ctx,
  cookie: string,
  producto: string,
  archivo: Buffer,
  { nombre = 'CargaBco.xlsx', forzar }: { nombre?: string; forzar?: number[] } = {},
) {
  const pedido = request(ctx.app)
    .post('/api/carga-banco')
    .set(CSRF)
    .set('Cookie', cookie)
    .field('producto', producto);
  if (forzar) pedido.field('forzar', JSON.stringify(forzar));
  return pedido.attach('archivo', archivo, {
    filename: nombre,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

describe('carga de banco API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is not for profile 4 and needs an active client', async () => {
    expect((await subir(ctx, await login(ctx, '44.444.444-4'), 'A', ALZAMIENTO)).status).toBe(403);
    expect((await subir(ctx, await login(ctx), 'A', ALZAMIENTO)).status).toBe(409);
  });

  it('loads row by row, lists the duplicates and records the history of each loaded row', async () => {
    const res = await subir(ctx, await conCliente(ctx), 'A', ALZAMIENTO);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      producto: 'A',
      filas: 4,
      cargadas: 2,
      omitidas: 1,
      duplicados: {
        forzable: true,
        titulos: ['PPU', 'N.Operación', 'Factura', 'Rut', 'Razón Social'],
        filas: [{ fila: 3, valores: ['BBBB22', 'OP2', '', '-', ''] }],
      },
      errores: [],
    });
    expect(llamadas(ctx, 'spCargaBancoAlzamiento')[0]?.inputs).toEqual({
      MaestroID: -1,
      ClienteID: 2,
      PPU: 'AAAA11',
      NroOperacion: 'OP1',
      FechaRecepcionBanco: '01/02/2016',
    });
    expect(llamadas(ctx, 'sp_HistoricoCarga')).toHaveLength(3);
    expect(llamadas(ctx, 'sp_HistoricoCarga')[0]?.inputs).toEqual({
      ClienteID: 2,
      TipoSolicitudID: 'A',
      PPU: 'AAAA11',
      NroOperacion: 'OP1',
      NroFactura: 0,
    });
  });

  it('loads again only the ticked duplicates, with MaestroID -2', async () => {
    const res = await subir(ctx, await conCliente(ctx), 'A', ALZAMIENTO, { forzar: [3] });

    expect(res.body).toMatchObject({ cargadas: 1, duplicados: { filas: [] } });
    const cargas = llamadas(ctx, 'spCargaBancoAlzamiento');
    expect(cargas).toHaveLength(1);
    expect(cargas[0]?.inputs).toMatchObject({ MaestroID: -2, PPU: 'BBBB22' });
  });

  it('reports the duplicates of a load that cannot force them', async () => {
    const archivo = excelDePrueba([
      ['Operación'],
      [445566, null, null, null, null, null, null, null, null, null, null, null, '12', 'BCDF'],
    ]);
    const cookie = await conCliente(ctx);
    const res = await subir(ctx, cookie, 'X', archivo);

    expect(res.body.duplicados).toEqual({
      forzable: false,
      titulos: ['PPU', 'N.Operación'],
      filas: [{ fila: 2, valores: ['BCDF12', '445566'] }],
    });
    expect((await subir(ctx, cookie, 'X', archivo, { forzar: [2] })).status).toBe(400);
  });

  it('reports a row with text in a numeric column and goes on with the rest', async () => {
    const archivo = excelDePrueba([
      Array.from({ length: 13 }, (_, i) => `T${String(i)}`),
      [null, null, null, null, null, null, null, null, null, null, 'OP1', null, 'uno'],
      [null, null, null, null, null, null, null, null, null, null, 'OP2', null, 1],
    ]);
    const res = await subir(ctx, await conCliente(ctx), 'M', archivo);

    expect(res.body).toMatchObject({
      cargadas: 1,
      errores: [{ fila: 2, mensaje: 'Columna M (T12): "uno" no es un número' }],
    });
  });

  it('rejects a missing file, another extension, a non-Excel file and an unknown product', async () => {
    const cookie = await conCliente(ctx);
    const sinArchivo = await request(ctx.app)
      .post('/api/carga-banco')
      .set(CSRF)
      .set('Cookie', cookie)
      .field('producto', 'A');
    expect(sinArchivo.status).toBe(400);
    expect((await subir(ctx, cookie, 'A', ALZAMIENTO, { nombre: 'carga.csv' })).status).toBe(400);
    expect((await subir(ctx, cookie, 'A', Buffer.from('PPU;OP\nAAAA11;1'))).status).toBe(400);
    expect((await subir(ctx, cookie, 'Z', ALZAMIENTO)).status).toBe(400);
    expect(llamadas(ctx, 'spCargaBancoAlzamiento')).toHaveLength(0);
  });
});
