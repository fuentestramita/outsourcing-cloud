import ExcelJS from 'exceljs';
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

const fila = {
  PRODUCTO: 1,
  SERVICIO: 3,
  DESTINO: 'COMUNA UNO',
  PESO: 0.5,
  DESTINATARIO: 'Cliente Uno ',
  CALLE: 'Calle',
  NUMERO: '12',
  COMPLEMENTO: null,
  REFERENCIA: '7788',
};

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaDocumentosChileExpress_v2: () => [fila, { ...fila, REFERENCIA: '7789' }],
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

function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

describe('chile express API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is not for profile 4 and needs no active client', async () => {
    const perfil4 = await login(ctx, '44.444.444-4');
    expect((await request(ctx.app).get('/api/chile-express').set('Cookie', perfil4)).status).toBe(
      403,
    );
    const res = await request(ctx.app)
      .get('/api/chile-express')
      .set('Cookie', await login(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 2 });
  });

  it('downloads an .xlsx with the ASP headers, values and the empty last columns', async () => {
    const res = await request(ctx.app)
      .get('/api/chile-express/excel')
      .set('Cookie', await login(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="CHILEEXPRESS.xlsx"');
    const libro = new ExcelJS.Workbook();
    const contenido = res.body as Buffer;
    await libro.xlsx.load(
      contenido.buffer.slice(
        contenido.byteOffset,
        contenido.byteOffset + contenido.byteLength,
      ) as ArrayBuffer,
    );
    const hoja = libro.worksheets[0];
    expect(hoja?.getRow(1).values).toEqual([
      undefined,
      'PRODUCTO',
      'SERVICIO',
      'DESTINO',
      'PESO',
      'DESTINATARIO',
      'CALLE',
      'NUMERO',
      'COMPLEMENTO',
      'REFERENCIA',
      'ALTO',
      'ANCHO',
      'LARGO',
      'CARGOEMPRESA',
      'VALOR',
      'CASILLA',
    ]);
    expect(hoja?.getRow(2).values).toEqual([
      undefined,
      1,
      3,
      'COMUNA UNO',
      0.5,
      'Cliente Uno',
      'Calle',
      '12',
      // An empty complement is an empty cell.
      undefined,
      '7788',
    ]);
    expect(hoja?.rowCount).toBe(3);
  });
});
