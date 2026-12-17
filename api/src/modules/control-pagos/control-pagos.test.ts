import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { BLOQUE_EXCEL, columnasExcel } from './control-pagos.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function fila(id: number, extra: Record<string, unknown> = {}) {
  return {
    MaestroID: id,
    Origen: 'BANCO',
    FechaRecepcionBanco: '05/03/2024',
    FechaCargaLimbo: null,
    TipoSolicitudID: 'T',
    TipoSolicitud: 'TRANSFERENCIA',
    NroOperacion: `OP${String(id)}`,
    Material: null,
    PPU: 'BCDF12',
    RutCliente: '1111111-1',
    RutAdquirente: '2222222-2',
    RutMeroTenedor: '3333333-3',
    Estado: 'INSCRITO',
    Folio: 123,
    CorrelativoEntrega: 12,
    AnoCorrelativo: 2024,
    NroDoctoReembolso: null,
    PeriodoEntregaGastos: null,
    FechaDepositoReembolso: null,
    MontoReembolso: null,
    NroFacturaCobro: 55,
    PeriodoEntregaCobro: '03/2024',
    NroDoctoPagoCobro: '77',
    FechaDepositoCobro: '10/04/2024',
    MontoFacturaCobro: 1000,
    ValorTramita: 1500.5,
    ValorInscripcion: null,
    ValorTransferencia: 20000,
    ValorNotaria: 3000,
    ValorCAV: 1000,
    ValorDespachoCorreo: 500,
    ValorAlzamientoTransferencia: 0,
    ValorAnotacion: null,
    Total: 2,
    TotalReembolso: 49000,
    TotalServicios: 3001,
    ...extra,
  };
}

function setup(archivos = fakeArchivos(['zeta/te12-2024.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListadoControlPago_v2: () => [fila(9), fila(8)],
    spGrabaReembolso_v2: () => ({ output: { Status: 2 } }),
    spGrabaCobros_v2: () => ({ output: { Status: 2 } }),
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    archivosClient: archivos.client,
  });
  return { app, fake, archivos };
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

function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const SIN_FILTROS = {
  ClienteID: 2,
  TipoSolicitudID: '',
  PPU: '',
  NroOperacion: '',
  RecepcionDesde: '',
  RecepcionHasta: '',
  CorrelativoDesde: -1,
  CorrelativoHasta: -1,
  EntregaDesde: '',
  EntregaHasta: '',
};

describe('control de pagos API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists a page of the active client with the filters and the totals', async () => {
    const res = await request(ctx.app)
      .get('/api/control-pagos')
      .query({
        producto: 'T',
        ano: 'todos',
        ppu: 'bcdf12',
        correlativoDesde: '3',
        entregaDesde: '01/03/2024',
        entregaHasta: '31/03/2024',
        page: 2,
        pageSize: 20,
      })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spListadoControlPago_v2')[0]?.inputs).toEqual({
      ...SIN_FILTROS,
      TipoSolicitudID: 'T',
      AnoProceso: -1,
      PPU: 'BCDF12',
      CorrelativoDesde: 3,
      EntregaDesde: '01/03/2024',
      EntregaHasta: '31/03/2024',
      Pagina: 2,
      TamanoPagina: 20,
    });
    expect(res.body).toMatchObject({
      vista: 'T',
      total: 2,
      totalReembolso: 49000,
      totalServicios: 3001,
      page: 2,
      pageSize: 20,
    });
    expect(res.body.items[0]).toMatchObject({
      id: 9,
      rut: '2222222-2',
      pdf: 'TE12-2024.pdf',
      nroDoctoReembolso: null,
      periodoEntregaReembolso: '',
      nroFacturaCobro: 55,
      valorServicio: 1500.5,
      valorTgr: 0,
      enlacePdf: { nombre: 'TE12-2024.pdf', ref: expect.any(String) as string },
    });
    // One call per page, in the client's folder (both rows are in the same delivery).
    const pedido = { carpeta: 'Zeta', nombre: 'TE12-2024.pdf' };
    expect(ctx.archivos.calls).toEqual([[pedido, pedido]]);
  });

  it('defaults to the current year and shows the client RUT of the chosen product', async () => {
    const res = await request(ctx.app)
      .get('/api/control-pagos')
      .query({ producto: 'P' })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spListadoControlPago_v2')[0]?.inputs).toMatchObject({
      AnoProceso: new Date().getFullYear(),
      TipoSolicitudID: 'P',
    });
    expect(res.body.items[0]).toMatchObject({
      rut: '1111111-1',
      pdf: 'PE12-2024.pdf',
      enlacePdf: null,
    });
  });

  it('rejects wrong filters with 400', async () => {
    const res = await request(ctx.app)
      .get('/api/control-pagos')
      .query({ producto: 'X', correlativoDesde: '5', correlativoHasta: '2', ano: '1990' })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(400);
    const campos = (res.body.error.details as { path: string }[]).map((e) => e.path);
    expect(campos).toEqual(expect.arrayContaining(['query.producto', 'query.ano']));
    expect(llamadas(ctx, 'spListadoControlPago_v2')).toHaveLength(0);
  });

  it('needs a session and an active client', async () => {
    const sinCliente = await request(ctx.app)
      .get('/api/control-pagos')
      .set('Cookie', await login(ctx));
    expect(sinCliente.status).toBe(409);

    const anonimo = await request(ctx.app).get('/api/control-pagos');
    expect(anonimo.status).toBe(401);
  });

  it('exports the reimbursements in blocks with the columns of the product', async () => {
    let bloques = 0;
    ctx.fake.handlers.spListadoControlPago_v2 = ({ Pagina }) => {
      bloques++;
      return Pagina === 1
        ? Array.from({ length: BLOQUE_EXCEL }, (_, i) => fila(i + 1, { TipoSolicitudID: 'M' }))
        : [fila(9999, { RutMeroTenedor: '7777777-7' })];
    };

    const res = await request(ctx.app)
      .get('/api/control-pagos/excel/reembolso')
      .query({ producto: 'M' })
      .set('Cookie', await sesion(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('ControlPagosReembolso');
    expect(bloques).toBe(2);
    const libro = new ExcelJS.Workbook();
    const contenido = res.body as Buffer;
    await libro.xlsx.load(
      contenido.buffer.slice(
        contenido.byteOffset,
        contenido.byteOffset + contenido.byteLength,
      ) as ArrayBuffer,
    );
    const hoja = libro.getWorksheet('Reembolso');
    const titulos = columnasExcel('M', 'reembolso').map((c) => c.titulo);
    expect(hoja?.getRow(1).values).toEqual([undefined, ...titulos]);
    expect(titulos).toContain('Valor Anotación');
    expect(titulos).not.toContain('Valor Servicio');
    expect(hoja?.rowCount).toBe(BLOQUE_EXCEL + 2);
    expect(hoja?.getRow(BLOQUE_EXCEL + 2).getCell(titulos.indexOf('RUT Cliente') + 1).value).toBe(
      '7777777-7',
    );
  });

  it('keeps the ASP titles of each product', () => {
    const titulos = (vista: Parameters<typeof columnasExcel>[0]) =>
      columnasExcel(vista, 'reembolso').map((c) => c.titulo);
    expect(titulos('A')[0]).toBe('Fecha Ingreso RNVM');
    expect(titulos('P')).toEqual(
      expect.arrayContaining(['Fecha Recepción Banco', 'N°Material/Bien', 'Periodo Entrega']),
    );
    expect(titulos('T')).toContain('Periodo Entrega Reembolso');
    expect(titulos('P')).not.toContain('Periodo Entrega Reembolso');
  });

  it('exports the service charges with the service value', () => {
    const titulos = columnasExcel('T', 'cobros').map((c) => c.titulo);
    expect(titulos).toEqual(
      expect.arrayContaining(['Nro.Factura Cobro', 'Valor Servicio', 'Valor TGR']),
    );
    expect(titulos).not.toContain('Docto.Reembolso');
  });

  it('assigns a reimbursement to every row of the filtered list', async () => {
    const res = await request(ctx.app)
      .post('/api/control-pagos/reembolso')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({
        filtros: { producto: 'M', ano: 2024, correlativoDesde: 4, correlativoHasta: 4 },
        datos: { nroDocto: '123', fechaDeposito: '15/04/2024', monto: 45000 },
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ asignados: 2 });
    expect(llamadas(ctx, 'spGrabaReembolso_v2')[0]?.inputs).toEqual({
      ...SIN_FILTROS,
      TipoSolicitudID: 'M',
      AnoProceso: 2024,
      CorrelativoDesde: 4,
      CorrelativoHasta: 4,
      NroDocto: 123,
      FechaDeposito: '15/04/2024',
      Monto: 45000,
      PeriodoEntrega: '',
    });
  });

  it('assigns a service charge; empty values travel as null', async () => {
    const res = await request(ctx.app)
      .post('/api/control-pagos/cobro')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ filtros: { ano: 'todos' }, datos: { nroFactura: '88', periodoEntrega: '04/2024' } });

    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spGrabaCobros_v2')[0]?.inputs).toMatchObject({
      AnoProceso: -1,
      NroFactura: 88,
      PeriodoEntrega: '04/2024',
      NroDoctoPago: null,
      FechaDeposito: '',
      Monto: null,
    });
  });

  it('rejects an assignment without data or with wrong values', async () => {
    const cookie = await sesion(ctx);
    const vacio = await request(ctx.app)
      .post('/api/control-pagos/reembolso')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ filtros: {}, datos: {} });
    expect(vacio.status).toBe(400);
    expect(vacio.body.error.details[0].path).toBe('body.datos.nroDocto');

    const malo = await request(ctx.app)
      .post('/api/control-pagos/cobro')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ filtros: {}, datos: { nroDoctoPago: 'A1', monto: 10.555 } });
    expect(malo.status).toBe(400);
    const campos = (malo.body.error.details as { path: string }[]).map((e) => e.path);
    expect(campos).toEqual(expect.arrayContaining(['body.datos.nroDoctoPago', 'body.datos.monto']));
    expect(llamadas(ctx, 'spGrabaReembolso_v2')).toHaveLength(0);
    expect(llamadas(ctx, 'spGrabaCobros_v2')).toHaveLength(0);
  });

  it('lets profile 4 list but not assign', async () => {
    const cookie = await sesion(ctx, '44.444.444-4');
    const lista = await request(ctx.app).get('/api/control-pagos').set('Cookie', cookie);
    expect(lista.status).toBe(200);

    for (const ruta of ['reembolso', 'cobro']) {
      const res = await request(ctx.app)
        .post(`/api/control-pagos/${ruta}`)
        .set(CSRF)
        .set('Cookie', cookie)
        .send({ filtros: {}, datos: { monto: 100 } });
      expect(res.status).toBe(403);
    }
    expect(llamadas(ctx, 'spGrabaReembolso_v2')).toHaveLength(0);
    expect(llamadas(ctx, 'spGrabaCobros_v2')).toHaveLength(0);
  });
});
