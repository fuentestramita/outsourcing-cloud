import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { HojaEntrega } from './reporte-entregas.hoja.js';
import { nombreWord, type PaginaEntregas } from './reporte-entregas.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
  '99.999.999-9': { UserID: 99, Perfil: 2 },
};

const fila = {
  MaestroID: 900,
  TipoSolicitudID: 'P',
  PPU: 'BCDF12',
  FechaRecepcionBanco: '05/03/2025',
  NroFactura: 68947,
  NroOperacion: '7788',
  FechaEntrega: '20/03/2025',
  CorrelativoEntrega: 315,
  AnoCorrelativo: 2025,
  Total: 61,
};

const sinCorrelativo = {
  ...fila,
  MaestroID: 901,
  NroFactura: null,
  FechaEntrega: null,
  CorrelativoEntrega: 0,
};

const sinMontos = {
  PPU: 'BCDF12',
  NroPlacas: 2,
  NroOperacion: '7788',
  NroFactura: 68947,
  NroSolicitud: null,
  Fecha: '05/03/2025',
  Observacion: 'Sin observaciones',
  ObservacionEntrega: 'Faltan placas',
  MaestroID: 900,
};

const filaHoja = {
  ...sinMontos,
  ValorInscripcion: 1000,
  ValorNotaria: 2500,
  ValorTramita: 0.3,
  ValorTag: null,
  ValordespachoCorreo: 100,
  ValorTransferencia: 3000,
  ValorAlzamientoTransferencia: 500,
  ValorCAV: 1000,
};

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListaEntregas_v2: () => [fila, sinCorrelativo],
    spGetListadoEntregaWord: ({ NroEntrega }) => (NroEntrega === 315 ? [filaHoja] : []),
    spGetListadoEntregaTRWord: () =>
      Array.from({ length: 11 }, (_, i) => ({ ...filaHoja, MaestroID: i + 1 })),
    spGetListadoEntregaRIWord: () => [
      { ...sinMontos, SolicitudBanco: true, ObservacionEntrega: null },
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

async function login(ctx: Ctx, usuario = '11.111.111-1') {
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  return cookieOf(res);
}

async function sesion(ctx: Ctx, usuario = '11.111.111-1') {
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', await login(ctx, usuario))
    .send({ clienteId: 2 });
  return cookieOf(res);
}

const llamadas = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spListaEntregas_v2');

describe('reporte de entregas API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('requires a session, an active client and a known profile', async () => {
    expect((await request(ctx.app).get('/api/reporte-entregas')).status).toBe(401);

    const sinCliente = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({ nroEntrega: '1' })
      .set('Cookie', await login(ctx));
    expect(sinCliente.status).toBe(409);

    const perfil2 = await request(ctx.app)
      .post('/api/auth/login')
      .set(CSRF)
      .send({ usuario: '99.999.999-9', clave: 'x' });
    expect(perfil2.status).not.toBe(200);
  });

  it('lists the deliveries of the active client as the ASP shows them', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({ nroEntrega: '315', page: '2', pageSize: '10' })
      .set('Cookie', await sesion(ctx, '44.444.444-4'));

    expect(res.status).toBe(200);
    const pagina = res.body as PaginaEntregas;
    expect(pagina).toMatchObject({ total: 61, page: 2, pageSize: 10 });
    expect(pagina.items).toEqual([
      {
        id: 900,
        numero: 11,
        correlativo: '315/2025',
        ppu: 'BCDF12-9',
        fechaRecepcion: '05/03/2025',
        fechaEntrega: '20/03/2025',
        nroFactura: '68947',
        nroOperacion: '7788',
      },
      expect.objectContaining({
        id: 901,
        numero: 12,
        correlativo: '',
        nroFactura: '',
        fechaEntrega: '',
      }),
    ]);
    expect(llamadas(ctx)[0]?.inputs).toEqual({
      ClienteID: 2,
      TipoSolicitudID: 'P',
      AnoProceso: new Date().getFullYear(),
      NroEntrega: 315,
      FechaEntrega: '',
      FechaRecepcion: '',
      Pagina: 2,
      TamanoPagina: 10,
    });
  });

  it('passes "todos" as -1 and the dates as typed', async () => {
    const res = await request(ctx.app)
      .get('/api/reporte-entregas')
      .query({
        producto: 'T',
        ano: 'todos',
        fechaEntrega: '20/03/2025',
        fechaRecepcion: '05/03/2025',
      })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(llamadas(ctx)[0]?.inputs).toMatchObject({
      TipoSolicitudID: 'T',
      AnoProceso: -1,
      NroEntrega: -1,
      FechaEntrega: '20/03/2025',
      FechaRecepcion: '05/03/2025',
    });
  });

  it('rejects a search without delivery number nor dates, as the ASP', async () => {
    const cookie = await sesion(ctx);
    for (const query of [
      {},
      { ano: '2025' },
      { producto: 'M', nroEntrega: '1' },
      { nroEntrega: 'x' },
      { fechaEntrega: '31/02/2025' },
      { nroEntrega: '1', pageSize: '500' },
    ]) {
      const res = await request(ctx.app)
        .get('/api/reporte-entregas')
        .query(query)
        .set('Cookie', cookie);
      expect(res.status, JSON.stringify(query)).toBe(400);
    }
    expect(llamadas(ctx)).toHaveLength(0);
  });

  describe('sheet of a delivery', () => {
    const pedir = async (ruta: string, usuario?: string) =>
      request(ctx.app)
        .get(`/api/reporte-entregas/${ruta}`)
        .set('Cookie', await sesion(ctx, usuario));

    it('fills the Primera Inscripción page with blank rows and totals, as the ASP', async () => {
      const res = await pedir('P/2025/315', '44.444.444-4');

      expect(res.status).toBe(200);
      const hoja = res.body as HojaEntrega;
      expect(hoja).toMatchObject({
        titulo: 'Primera Inscripción',
        numero: '315-2025',
        cliente: 'ZETA',
        observaciones: 'Faltan placas',
      });
      expect(hoja.fecha).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      expect(hoja.paginas).toHaveLength(1);
      const [pagina] = hoja.paginas;
      expect(pagina?.filas).toHaveLength(20);
      // Without check digit and with the amounts as stored.
      expect(pagina?.filas[0]).toEqual(
        '1|BCDF12|2|7788|68947||05/03/2025|1000|2500|0,3|0|100|Sin observaciones'.split('|'),
      );
      expect(pagina?.filas[1]).toEqual(['2', ...Array<string>(12).fill('')]);
      expect(pagina?.totales).toEqual([
        { etiqueta: 'Total Página', celdas: ['1.000', '2.500', '0,30', '0,00', '100,00', ''] },
        { etiqueta: 'Total Final', celdas: ['1.000', '2.500', '0,30', '0,00', '100,00', ''] },
      ]);
      const llamada = ctx.fake.calls.find((c) => c.proc === 'spGetListadoEntregaWord');
      expect(llamada?.inputs).toEqual({ ClienteId: 2, NroEntrega: 315, Ano: 2025 });
    });

    it('prints Transferencia in pages of 10 rows with the sum of the amounts', async () => {
      const hoja = (await pedir('T/2025/4')).body as HojaEntrega;

      expect(hoja.paginas.map((p) => p.filas.length)).toEqual([10, 10]);
      expect(hoja.paginas[0]?.filas[0]?.[1]).toBe('BCDF12-9');
      expect(hoja.paginas[0]?.totales.map((t) => t.etiqueta)).toEqual(['Total Página']);
      expect(hoja.paginas[1]?.filas[0]?.[0]).toBe('11');
      expect(hoja.paginas[1]?.totales).toEqual([
        {
          etiqueta: 'Total Página',
          celdas: ['2.500', '3.000', '500', '100', '1.000', '0,30', '7.000'],
        },
        {
          etiqueta: 'Total Final',
          celdas: ['27.500', '33.000', '5.500', '1.100', '11.000', '3,30', '77.000'],
        },
      ]);
    });

    it('shows Reingreso without amounts nor totals', async () => {
      const hoja = (await pedir('R/2025/4')).body as HojaEntrega;

      expect(hoja.paginas[0]?.filas).toHaveLength(35);
      expect(hoja.paginas[0]?.filas[0]).toEqual(
        '1|BCDF12|7788|SI||05/03/2025|Reingreso'.split('|'),
      );
      expect(hoja.paginas[0]?.totales).toEqual([]);
    });

    it('downloads the sheet as a .docx file', async () => {
      const res = await request(ctx.app)
        .get('/api/reporte-entregas/T/2025/4/word')
        .set('Cookie', await sesion(ctx))
        .responseType('blob');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('wordprocessingml.document');
      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="entrega_4_Zeta_2025.docx"',
      );
      expect((res.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    });

    it('names the file with letters any system accepts', () => {
      expect(nombreWord('Bañados & "Cía" Ltda.', { producto: 'P', ano: 2025, nroEntrega: 7 })).toBe(
        'entrega_7_Banados_Cia_Ltda._2025.docx',
      );
    });

    it('answers 404 without rows and 400 with invalid parameters', async () => {
      expect((await pedir('P/2025/316')).status).toBe(404);
      expect((await pedir('P/2025/316/word')).status).toBe(404);
      for (const ruta of ['M/2025/1', 'P/todos/1', 'P/2025/0', 'P/1990/1', 'P/2025/x/word']) {
        expect((await pedir(ruta)).status, ruta).toBe(400);
      }
      expect((await request(ctx.app).get('/api/reporte-entregas/P/2025/315/word')).status).toBe(
        401,
      );
    });
  });
});
