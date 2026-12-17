import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { hoyChile } from '../../shared/excel.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const fila = (ppu: string, nroOperacion: string | null, avaluo: number) => ({
  PPU: ppu,
  NroOperacion: nroOperacion,
  AvaluoFiscal: avaluo,
  '': 1.5,
  DerechoMunicipal: avaluo * 0.015,
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    // Unordered, as the procedure returns them.
    spListadoAvaluoFiscal: () => [
      fila('XYZW12', '300', 8_000_000),
      fila('BCDF12', null, 12_500_000),
      fila('KLMN34', '200', 5_000_000),
    ],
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

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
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

/** Collects a binary response body as a Buffer. */
function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

describe('avaluo fiscal API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists the client rows ordered by plate and paged', async () => {
    const res = await request(ctx.app)
      .get('/api/avaluo-fiscal')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(ctx.fake.calls.find((c) => c.proc === 'spListadoAvaluoFiscal')?.inputs).toEqual({
      ClienteID: 2,
    });
    expect(res.body).toMatchObject({ total: 3, page: 1, pageSize: 50 });
    expect(res.body.items.map((i: { ppu: string }) => i.ppu)).toEqual([
      'BCDF12',
      'KLMN34',
      'XYZW12',
    ]);
    expect(res.body.items[0]).toEqual({
      ppu: 'BCDF12',
      nroOperacion: '',
      avaluoFiscal: 12_500_000,
      tasa: 1.5,
      derechoMunicipal: 187_500,
    });
  });

  it('downloads an .xlsx with the ASP columns', async () => {
    const res = await request(ctx.app)
      .get('/api/avaluo-fiscal/excel')
      .set('Cookie', await sesion(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="AvaluoFiscal${hoyChile()}.xlsx"`,
    );

    const libro = new ExcelJS.Workbook();
    // exceljs declares its own Buffer type; a Node Buffer is what it reads at run time.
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
      'PPU',
      'Nro.Operacion',
      'Avaluo Fiscal',
      'Tasa',
      'Derecho Municipal',
    ]);
    // An empty operation number is an empty cell.
    expect(hoja?.getRow(2).values).toEqual([
      undefined,
      'BCDF12',
      undefined,
      12_500_000,
      1.5,
      187_500,
    ]);
    expect(hoja?.rowCount).toBe(4);
  });

  it('is for profiles 0, 1 and 3', async () => {
    const uno = await request(ctx.app)
      .get('/api/avaluo-fiscal')
      .set('Cookie', await sesion(ctx, '22.222.222-2'));
    expect(uno.status).toBe(200);

    const cuatro = await request(ctx.app)
      .get('/api/avaluo-fiscal/excel')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(cuatro.status).toBe(403);
  });

  it('formats today in Chile', () => {
    // 02:00 UTC on 1 March is still 28 February in Santiago.
    expect(hoyChile(new Date('2025-03-01T02:00:00Z'))).toBe('20250228');
  });
});
