import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { hoyChile } from '../../shared/excel.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { BLOQUE_EXCEL, completarConDespacho, type Documento } from './documentos.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function filaLista(id: number, total: number | null, extra: Record<string, unknown> = {}) {
  return {
    MaestroDocumentoID: id,
    ClienteID: 2,
    NroOperacion: `OP${String(id)}`,
    FechaRecepcionBanco: '05/03/2024',
    CodigoDespachoCorreo: null,
    RutCliente: '12345678-5',
    EstadoEntrega: false,
    Observacion: null,
    ChileExpress: false,
    ClaveCorreo: null,
    RazonSocialCliente: 'Empresa Prueba',
    DireccionCliente: 'Calle Uno',
    NumeroDireccionCliente: '10',
    ComplementoDireccionCliente: null,
    ComunaCliente: 'Comuna',
    CiudadCliente: 'Ciudad',
    ContactoCliente: null,
    TelefonoContacto: null,
    EmailContacto: null,
    FechaEntregaChilexpress: null,
    Total: total,
    ...extra,
  };
}

function filaDatos(id: number, extra: Record<string, unknown> = {}) {
  return {
    MaestroDocumentoID: id,
    NroOperacion: 'OP7',
    FechaDigitado: '01/03/2024',
    FechaRecepcionBanco: '05/03/2024',
    CodigoDespachoCorreo: 'D2 000000000007',
    RutCliente: '12345678-5',
    RazonSocialCliente: 'Empresa Prueba',
    DireccionCliente: '',
    NumeroDireccionCliente: null,
    ComplementoDireccionCliente: null,
    ComunaCliente: null,
    CiudadCliente: null,
    ContactoCliente: null,
    TelefonoContacto: null,
    EmailContacto: null,
    ImprimirParaDespachoCorreo: true,
    EstadoEntrega: false,
    ObservacionCorreoID: '-1',
    ChileExpress: true,
    ContratoLeasing: true,
    Cuponeras: false,
    Escrituras: null,
    Modificacion: false,
    ClaveCorreo: null,
    FechaEntregaChilexpress: null,
    FechaEntregaCorreo: null,
    Origen: 'BANCO',
    ...extra,
  };
}

const despacho = {
  RutCliente: '9999999-9',
  NombreRazonSocialCliente: 'Otro Nombre',
  NOperacion: 'OP7',
  Direccion: 'Calle Despacho',
  Comuna: 'Comuna D',
  Ciudad: 'Ciudad D',
  Contacto: 'Contacto D',
  TelefonoContacto: '22222222',
  EmailContacto: 'contacto@example.com',
};

function setup(archivos = fakeArchivos(['zeta/d2000000000009.pdf', 'zeta/d2000000000007.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spSelectDocumentos_v2: () => [
      filaLista(9, 2, { CodigoDespachoCorreo: 'D2 000000000009', ClaveCorreo: '0012' }),
      filaLista(8, 2, { EstadoEntrega: true }),
    ],
    spDatosMaestroDocumento: ({ MaestroDocumentoID }) =>
      MaestroDocumentoID === 7 || MaestroDocumentoID === -1 ? [filaDatos(7)] : [],
    spDatosCargaDespacho: () => [despacho],
    spInsertDocumento: ({ MaestroDocumentoID }) => ({
      output: { Status: MaestroDocumentoID === -1 ? 7 : MaestroDocumentoID },
    }),
    spDeleteMaestroDocumento: () => [],
    spAsignaCodigoDespachoCorreo_v2: () => ({ output: { Status: 2 } }),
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

function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const datosValidos = {
  nroOperacion: 'OP7',
  fechaRecepcionBanco: '05/03/2024',
  rutCliente: '12.345.678-5',
  razonSocial: 'Empresa Prueba',
  observacionCorreoId: null,
  imprimirParaDespacho: true,
};

describe('documentos API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists a page with the filters, without filtering by client', async () => {
    const res = await request(ctx.app)
      .get('/api/documentos')
      .query({
        rut: '12.345.678-5',
        soloEntregados: 'true',
        desde: '01/03/2024',
        page: 2,
        pageSize: 20,
      })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spSelectDocumentos_v2')[0]?.inputs).toEqual({
      NroOperacion: '',
      Rut: '12345678-5',
      SoloEntregados: true,
      FechaRecepcionInicio: '01/03/2024',
      FechaRecepcionFin: '',
      AntesDeID: -1,
      Pagina: 2,
      TamanoPagina: 20,
    });
    expect(res.body).toMatchObject({ total: 2, page: 2, pageSize: 20 });
    expect(res.body.items[1]).toEqual({
      id: 8,
      rutCliente: '12345678-5',
      nroOperacion: 'OP8',
      fechaRecepcionBanco: '05/03/2024',
      codigoDespachoCorreo: '',
      claveCorreo: '',
      estadoEntrega: true,
      observacion: '',
      chileExpress: false,
      pdfDespachoCorreo: null,
      pdfChileExpress: null,
      enlaceDespachoCorreo: null,
      enlaceChileExpress: null,
    });
    // Both PDFs of every row in one call, in the active client's folder as the ASP.
    expect(res.body.items[0]).toMatchObject({
      pdfDespachoCorreo: 'D2000000000009.pdf',
      pdfChileExpress: 'D0012.pdf',
      enlaceDespachoCorreo: { nombre: 'D2000000000009.pdf' },
      enlaceChileExpress: null,
    });
    expect(ctx.archivos.calls).toEqual([
      [
        { carpeta: 'Zeta', nombre: 'D2000000000009.pdf' },
        { carpeta: 'Zeta', nombre: 'D0012.pdf' },
      ],
    ]);
  });

  it('gives the links of the PDFs of a document that exist', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app).get('/api/documentos/7/archivos').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      pdfEntrega: { nombre: 'D2000000000007.pdf', ref: expect.any(String) as string },
      pdfChileExpress: null,
    });
    const falta = await request(ctx.app).get('/api/documentos/99/archivos').set('Cookie', cookie);
    expect(falta.status).toBe(404);
  });

  it('rejects an end date before the start date', async () => {
    const res = await request(ctx.app)
      .get('/api/documentos')
      .query({ desde: '10/03/2024', hasta: '01/03/2024' })
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('query.hasta');
  });

  it('exports every row to .xlsx reading blocks by id', async () => {
    const primerBloque = Array.from({ length: BLOQUE_EXCEL }, (_, i) =>
      filaLista(BLOQUE_EXCEL + 10 - i, null),
    );
    ctx.fake.handlers.spSelectDocumentos_v2 = ({ AntesDeID }) =>
      AntesDeID === -1
        ? primerBloque
        : [filaLista(3, null, { EstadoEntrega: true, ClaveCorreo: '0012' })];

    const res = await request(ctx.app)
      .get('/api/documentos/excel')
      .set('Cookie', await sesion(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="Documentos${hoyChile()}.xlsx"`,
    );
    const bloques = llamadas(ctx, 'spSelectDocumentos_v2').map((c) => c.inputs.AntesDeID);
    expect(bloques).toEqual([-1, 11]);

    const libro = new ExcelJS.Workbook();
    const contenido = res.body as Buffer;
    await libro.xlsx.load(
      contenido.buffer.slice(
        contenido.byteOffset,
        contenido.byteOffset + contenido.byteLength,
      ) as ArrayBuffer,
    );
    const hoja = libro.worksheets[0];
    expect(hoja?.getRow(1).getCell(1).value).toBe('Fecha Recepción Banco');
    expect(hoja?.getRow(1).getCell(17).value).toBe('Fecha Entrega Chilexpress');
    expect(hoja?.rowCount).toBe(BLOQUE_EXCEL + 2);
    const ultima = hoja?.getRow(BLOQUE_EXCEL + 2);
    expect(ultima?.getCell(3).value).toBe('Entrega Efectuada');
    // Codes stay text, leading zeros included.
    expect(ultima?.getCell(5).value).toBe('0012');
  });

  it('reads a document and fills its empty fields from the dispatch load', async () => {
    const res = await request(ctx.app)
      .get('/api/documentos/7')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: 7,
      origen: 'BANCO',
      rutCliente: '12345678-5',
      razonSocial: 'Empresa Prueba',
      direccion: 'Calle Despacho',
      contacto: 'Contacto D',
      contratoLeasing: true,
      escrituras: false,
      observacionCorreoId: null,
      pdfEntrega: 'D2000000000007.pdf',
      pdfChileExpress: null,
    });
    expect(llamadas(ctx, 'spDatosMaestroDocumento')[0]?.inputs).toEqual({
      MaestroDocumentoID: 7,
      NroOperacion: '',
    });
  });

  it('answers 404 for an unknown id', async () => {
    const res = await request(ctx.app)
      .get('/api/documentos/99')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(404);
  });

  it('searches by operation and offers a new document when only the dispatch load exists', async () => {
    ctx.fake.handlers.spDatosMaestroDocumento = () => [];
    const cookie = await sesion(ctx);

    const res = await request(ctx.app)
      .get('/api/documentos/buscar')
      .query({ nroOperacion: 'OP7' })
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: null, nroOperacion: 'OP7', rutCliente: '9999999-9' });

    ctx.fake.handlers.spDatosCargaDespacho = () => [];
    const nada = await request(ctx.app)
      .get('/api/documentos/buscar')
      .query({ nroOperacion: 'OP7' })
      .set('Cookie', cookie);
    expect(nada.status).toBe(404);
  });

  it('creates with the active client and sends empty dates as null', async () => {
    const res = await request(ctx.app)
      .post('/api/documentos')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datosValidos);

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertDocumento')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      MaestroDocumentoID: -1,
      NroOperacion: 'OP7',
      RutCliente: '12345678-5',
      FechaRecepcionBanco: '05/03/2024',
      FechaEntregaChilexpress: null,
      ObservacionCorreo: '-1',
      ImprimirParaDespacho: true,
      ChileExpress: false,
      ClaveCorreo: '',
    });
  });

  it('validates the form', async () => {
    const res = await request(ctx.app)
      .post('/api/documentos')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datosValidos, nroOperacion: '1234567890123', fechaRecepcionBanco: '31/02/2024' });

    expect(res.status).toBe(400);
    const paths = (res.body.error.details as { path: string }[]).map((d) => d.path).sort();
    expect(paths).toEqual(['body.fechaRecepcionBanco', 'body.nroOperacion']);
    expect(llamadas(ctx, 'spInsertDocumento')).toHaveLength(0);
  });

  it('updates and deletes only existing documents', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put('/api/documentos/7')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datosValidos, observacionCorreoId: 3 });
    expect(put.status).toBe(200);
    expect(llamadas(ctx, 'spInsertDocumento')[0]?.inputs).toMatchObject({
      MaestroDocumentoID: 7,
      ObservacionCorreo: '3',
    });

    const borrar = await request(ctx.app)
      .delete('/api/documentos/99')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(borrar.status).toBe(404);
    expect(llamadas(ctx, 'spDeleteMaestroDocumento')).toHaveLength(0);

    const ok = await request(ctx.app).delete('/api/documentos/7').set(CSRF).set('Cookie', cookie);
    expect(ok.status).toBe(204);
  });

  it('assigns the ChileExpress code with parameters', async () => {
    const res = await request(ctx.app)
      .post('/api/documentos/asignar-chileexpress')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ids: [8, 9], claveCorreo: " 12'34 " });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ actualizados: 2 });
    expect(llamadas(ctx, 'spAsignaCodigoDespachoCorreo_v2')[0]?.inputs).toEqual({
      MaestroDocumentoIDs: '8,9',
      ClaveCorreo: "12'34",
    });
  });

  it('is for profiles 0, 1 and 3', async () => {
    const uno = await request(ctx.app)
      .get('/api/documentos')
      .set('Cookie', await sesion(ctx, '22.222.222-2'));
    expect(uno.status).toBe(200);

    const cuatro = await request(ctx.app)
      .get('/api/documentos')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(cuatro.status).toBe(403);
  });
});

describe('completarConDespacho', () => {
  const base = { contacto: '', rutCliente: '1-9', razonSocial: '' } as unknown as Documento;

  it('keeps a document that already has a contact', () => {
    const doc = { ...base, contacto: 'Alguien' };
    expect(completarConDespacho(doc, despacho)).toBe(doc);
  });

  it('only fills the empty fields', () => {
    const doc = completarConDespacho(base, despacho);
    expect(doc.rutCliente).toBe('1-9');
    expect(doc.razonSocial).toBe('Otro Nombre');
  });
});
