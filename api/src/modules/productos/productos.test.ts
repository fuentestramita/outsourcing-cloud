import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { CAMPOS_PRODUCTO } from './productos.repository.js';
import type { PaginaProductos } from './productos.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const RUT_CLIENTE = '76543210-3';

const producto = (MaestroID: number, extra: Record<string, unknown> = {}) => ({
  Total: 2,
  ...Object.fromEntries(CAMPOS_PRODUCTO.map((c) => [c, null])),
  MaestroID,
  ...extra,
});

const despacho = (MaestroID: number) => ({
  Total: 1,
  MaestroID,
  PPU: 'BCDF12',
  NroOperacion: '100',
  TipoSolicitudID: 'P',
  TipoSolicitud: 'Primera Inscripción',
  FechaRecepcionBanco: null,
  ClaveCorreo: null,
  RutCliente: null,
  CodigoDespachoCorreo: null,
  FechaEntregaCorreo: null,
  ObservacionDespachoCorreo: null,
  ObservacionCorreo: null,
  FechaRecepcionPadron: null,
});

function setup(archivos = fakeArchivos(['zeta/tbcdf12.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spGetDatosCliente: () => [{ RutCliente: ` ${RUT_CLIENTE} `, Cliente: 'Zeta' }],
    spListaEstados: () => [
      { EstadoID: 1, Estado: 'Ingresada ' },
      { EstadoID: 2, Estado: 'Inscrita' },
    ],
    spListadoProducto_v2: () => [
      producto(9, {
        TipoSolicitudID: 'T',
        TipoSolicitud: 'Transferencia',
        RutAdquirente: RUT_CLIENTE,
        Origen: 'BANCO',
        PPU: 'BCDF12',
      }),
      producto(8, {
        TipoSolicitudID: 'T',
        TipoSolicitud: 'Transferencia',
        RutAdquirente: '11111111-1',
      }),
    ],
    spListadoDespachoCorreo_v2: () => [despacho(7)],
    spDeleteProducto_v2: ({ MaestroIDs }) => ({
      output: { Status: MaestroIDs === '404' ? 0 : String(MaestroIDs).split(',').length },
    }),
    spAsignaProducto_v2: () => ({ output: { Status: 2 } }),
    spGetLabelExcel: () => [
      {
        Nombre: 'Persona',
        NroOperacion: '1',
        TipoVehiculo: null,
        Ejecutivo: null,
        Sucursal: null,
        PPU: 'BCDF12',
        Direccion: null,
        Comuna: null,
        Ciudad: null,
      },
    ],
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

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

async function hoja(res: request.Response) {
  const libro = new ExcelJS.Workbook();
  const contenido = res.body as Buffer;
  await libro.xlsx.load(
    contenido.buffer.slice(
      contenido.byteOffset,
      contenido.byteOffset + contenido.byteLength,
    ) as ArrayBuffer,
  );
  const primera = libro.worksheets[0];
  if (!primera) throw new Error('no worksheet');
  const filas: unknown[][] = [];
  primera.eachRow((fila) => filas.push((fila.values as unknown[]).slice(1)));
  return filas;
}

describe('productos API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('requires a session, the permission and an active client', async () => {
    expect((await request(ctx.app).get('/api/productos')).status).toBe(401);

    const sinPermiso = await request(ctx.app)
      .get('/api/productos')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(sinPermiso.status).toBe(403);

    const sinCliente = await request(ctx.app)
      .get('/api/productos')
      .set('Cookie', await login(ctx));
    expect(sinCliente.status).toBe(409);
  });

  it('lists the states trimmed', async () => {
    const res = await request(ctx.app)
      .get('/api/productos/estados')
      .set('Cookie', await login(ctx));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [
        { id: 1, nombre: 'Ingresada' },
        { id: 2, nombre: 'Inscrita' },
      ],
    });
  });

  it('lists the client products with the Transferencia layout and the procedure filters', async () => {
    const res = await request(ctx.app)
      .get('/api/productos')
      .query({
        anos: '2025,2026',
        estados: '1,2',
        digitacionDesde: '01/03/2025',
        correlativoDesde: '5',
        rut: '11.111.111-1',
        tag: 'true',
      })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    const pagina = res.body as PaginaProductos;
    expect(pagina).toMatchObject({ vista: 'T', total: 2, page: 1, pageSize: 120 });
    expect(pagina.columnas.slice(0, 3).map((c) => c.titulo)).toEqual([
      'Origen',
      'Fecha Recepción Banco',
      'Tipo Producto',
    ]);
    expect(pagina.items.map((i) => [i.id, i.celdas[0], i.celdas[2]])).toEqual([
      [9, 'BANCO', 'Transferencia A BANCO'],
      [8, '', 'Transferencia A CLIENTE'],
    ]);
    // PPU and operation number open the form of the product of each row, as the ASP links.
    expect(pagina.columnas.filter((c) => c.abreFormulario).map((c) => c.titulo)).toEqual([
      'Nro.Operación',
      'PPU',
    ]);
    expect(pagina.items[0]?.registro).toMatchObject({ producto: 'T', ppu: 'BCDF12' });
    // The PDF columns of the row with a plate, in one call; only the existing file has a link.
    const titulos = pagina.columnas.map((c) => c.titulo);
    const tr = titulos.indexOf('Pdf Tr.');
    expect(pagina.items[0]?.celdas[tr]).toBe('TBCDF12.pdf');
    expect(pagina.items[0]?.enlaces).toEqual({
      [tr]: { nombre: 'TBCDF12.pdf', ref: expect.any(String) as string },
    });
    expect(pagina.items[1]?.enlaces).toEqual({});
    expect(ctx.archivos.calls).toHaveLength(1);
    expect(ctx.archivos.calls[0]?.map((a) => a.nombre)).toEqual(
      expect.arrayContaining(['BCDF12.pdf', 'PBCDF12.pdf', 'TBCDF12.pdf']),
    );
    expect(new Set(ctx.archivos.calls[0]?.map((a) => a.carpeta))).toEqual(new Set(['Zeta']));

    const [llamada] = llamadas(ctx, 'spListadoProducto_v2');
    expect(llamada?.inputs).toMatchObject({
      ClienteID: 2,
      TipoSolicitudID: '',
      AnosProceso: '2025,2026',
      Estados: '1,2',
      // As the ASP, an empty "hasta" takes its "desde".
      DigitacionDesde: '01/03/2025',
      DigitacionHasta: '01/03/2025',
      RecepcionDesde: '',
      CorrelativoDesde: 5,
      CorrelativoHasta: 5,
      Rut: '11111111-1',
      Tag: true,
      SolicitaDespacho: false,
      NroDocumento: -1,
      Pagina: 1,
      TamanoPagina: 120,
    });
  });

  it('uses the Despacho Correo procedure, with one year and one state', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .get('/api/productos')
      .query({ producto: 'C', anos: 'todos', estados: '2', soloAlerta: 'true' })
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    const pagina = res.body as PaginaProductos;
    expect(pagina.vista).toBe('C');
    expect(pagina.items[0]?.id).toBe(7);
    expect(llamadas(ctx, 'spListadoDespachoCorreo_v2')[0]?.inputs).toMatchObject({
      AnoProceso: -1,
      Estado: 2,
      NroOperacion: '0',
      EnAlerta: true,
    });
    expect(llamadas(ctx, 'spListadoProducto_v2')).toHaveLength(0);

    const variosAnos = await request(ctx.app)
      .get('/api/productos')
      .query({ producto: 'C', anos: '2025,2026' })
      .set('Cookie', cookie);
    expect(variosAnos.status).toBe(400);
  });

  it('rejects inconsistent filters', async () => {
    const cookie = await sesion(ctx);
    for (const query of [
      { digitacionHasta: '01/03/2025' },
      { recepcionDesde: '05/03/2025', recepcionHasta: '01/03/2025' },
      { correlativoDesde: '9', correlativoHasta: '3' },
      { anos: '2001' },
      { rut: '12.345' },
      { pageSize: '500' },
    ]) {
      const res = await request(ctx.app).get('/api/productos').query(query).set('Cookie', cookie);
      expect(res.status, JSON.stringify(query)).toBe(400);
    }
    expect(llamadas(ctx, 'spListadoProducto_v2')).toHaveLength(0);
  });

  it('deletes only the marked records of the active client', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .post('/api/productos/eliminar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ids: [9, 8] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ eliminados: 2 });
    expect(llamadas(ctx, 'spDeleteProducto_v2')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      MaestroIDs: '9,8',
    });

    const ajeno = await request(ctx.app)
      .post('/api/productos/eliminar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ids: [404] });
    expect(ajeno.status).toBe(404);

    const repetidos = await request(ctx.app)
      .post('/api/productos/eliminar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ids: [1, 1] });
    expect(repetidos.status).toBe(400);
  });

  it('lets profile 3 delete but not profile 4', async () => {
    const perfil3 = await request(ctx.app)
      .post('/api/productos/eliminar')
      .set(CSRF)
      .set('Cookie', await sesion(ctx, '33.333.333-3'))
      .send({ ids: [9] });
    expect(perfil3.status).toBe(200);

    const perfil4 = await request(ctx.app)
      .post('/api/productos/asignar')
      .set(CSRF)
      .set('Cookie', await sesion(ctx, '44.444.444-4'))
      .send({ filtros: {}, datos: {} });
    expect(perfil4.status).toBe(403);
  });

  it('assigns with the same filter as the list and only what was typed or marked', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .post('/api/productos/asignar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({
        filtros: { producto: 'P', anos: '2025', correlativoDesde: '12' },
        datos: { fechaIngresoRnvm: true, asignaFolio: true, folio: '123', anoFiltro: 'todos' },
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ asignados: 2 });
    expect(llamadas(ctx, 'spAsignaProducto_v2')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      TipoSolicitudID: 'P',
      AnosProceso: '2025',
      CorrelativoDesde: 12,
      AsignaFechaIngresoRNVM: true,
      AsignaFechaAnotacion: false,
      AsignaFolio: true,
      Folio: 123,
      EstadoAsignacion: -1,
      AnoFiltro: -1,
      ClaveCorreo: '',
      AsignaSLA: '',
    });

    const mantener = await request(ctx.app)
      .post('/api/productos/asignar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ filtros: { producto: 'P' }, datos: { sla: 'S1', estado: 3 } });
    expect(mantener.status).toBe(200);
    expect(llamadas(ctx, 'spAsignaProducto_v2')[1]?.inputs).toMatchObject({
      AnoFiltro: -2,
      AsignaSLA: 'S1',
      EstadoAsignacion: 3,
    });

    const despachoCorreo = await request(ctx.app)
      .post('/api/productos/asignar')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ filtros: { producto: 'C' }, datos: {} });
    expect(despachoCorreo.status).toBe(400);
  });

  it('exports the list to Excel reading the procedure in blocks', async () => {
    const res = await request(ctx.app)
      .get('/api/productos/excel')
      .query({ producto: 'T' })
      .set('Cookie', await sesion(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/Maestro\d{8}\.xlsx/);
    const filas = await hoja(res);
    expect(filas).toHaveLength(3);
    expect(filas[0]?.slice(0, 3)).toEqual(['#', 'INTERNO', 'AÑO FILTRO']);
    expect(filas[1]?.slice(0, 2)).toEqual([1, '9']);
    expect(llamadas(ctx, 'spListadoProducto_v2')[0]?.inputs).toMatchObject({
      Pagina: 1,
      TamanoPagina: 2000,
    });
  });

  it('requires Origen for PRETT and a single year for the labels', async () => {
    const cookie = await sesion(ctx);
    const sinOrigen = await request(ctx.app)
      .get('/api/productos/excel-prett')
      .set('Cookie', cookie);
    expect(sinOrigen.status).toBe(400);

    const prett = await request(ctx.app)
      .get('/api/productos/excel-prett')
      .query({ origen: 'BANCO' })
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    expect(prett.status).toBe(200);
    expect(prett.headers['content-disposition']).toMatch(/Prett\d{8}\.xlsx/);
    expect(await hoja(prett)).toHaveLength(3);

    const todos = await request(ctx.app)
      .get('/api/productos/etiquetas')
      .query({ anos: 'todos' })
      .set('Cookie', cookie);
    expect(todos.status).toBe(400);

    const etiquetas = await request(ctx.app)
      .get('/api/productos/etiquetas')
      .query({ producto: 'P', anos: '2025', correlativoDesde: '4' })
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    expect(etiquetas.status).toBe(200);
    expect(await hoja(etiquetas)).toHaveLength(2);
    expect(llamadas(ctx, 'spGetLabelExcel')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      CorelativoEntrega: 4,
      AnoCorrelativo: 2025,
    });
  });
});
