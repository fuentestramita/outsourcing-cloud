import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { columnasDvd } from './genera-dvd.columnas.js';
import { CAMPOS_DVD, type FilaDvd } from './genera-dvd.repository.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

/** A row of spListaArchivosDVD with every column the Excel uses (null unless given). */
const fila = (datos: Record<string, unknown>) => ({
  ...Object.fromEntries(CAMPOS_DVD.map((c) => [c, null])),
  // The procedure repeats Observacion: mssql answers both values in an array.
  Observacion: ['x', null],
  ...datos,
});

const FILAS = [
  fila({
    PPU: 'BCDF12',
    NroOperacion: '100',
    TipoSolicitud: 'Transferencia',
    Origen: 'Banco',
    EstadoAlzamiento: 'alzado',
    FechaRecepcionBanco: new Date(Date.UTC(2025, 3, 7)),
    DireccionAdquirente: 'Calle',
    NumeroDireccionAdquirente: '12',
    Comentario2: 'una\r\nlinea',
    ValorTramita: 1.5,
    ValorNotaria: 12500,
  }),
  fila({ PPU: 'KLMN34 ', NroOperacion: '200' }),
  fila({ PPU: 'BCDF12', NroOperacion: '300' }),
  fila({ PPU: null, NroOperacion: '400' }),
];

function setup(archivos = fakeArchivos(['zeta/tbcdf12.pdf', 'zeta/tklmn34.pdf'])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spListaArchivosDVD: ({ TipoSolicitudID }) => (TipoSolicitudID === 'T' ? FILAS : []),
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

function cookieOf(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

async function login(ctx: Ctx, usuario: string) {
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  return cookieOf(res);
}

async function sesion(ctx: Ctx, usuario = '22.222.222-2') {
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

const FILTROS = { producto: 'T', mes: '4', ano: '2025' };

describe('Genera DVD API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('downloads the Excel with the ASP titles and values', async () => {
    const res = await request(ctx.app)
      .get('/api/genera-dvd/excel')
      .query(FILTROS)
      .set('Cookie', await sesion(ctx))
      .buffer(true)
      .parse(binario);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="Transferencia_4_2025.xlsx"',
    );

    const libro = new ExcelJS.Workbook();
    const contenido = res.body as Buffer;
    await libro.xlsx.load(
      contenido.buffer.slice(
        contenido.byteOffset,
        contenido.byteOffset + contenido.byteLength,
      ) as ArrayBuffer,
    );
    const hoja = libro.worksheets[0];
    const titulos = hoja?.getRow(1).values as unknown[];
    expect(titulos.slice(1, 7)).toEqual([
      'Origen',
      'Fecha Recepción Banco',
      'Tipo Producto',
      'Nro.Operación',
      'Estado Alzamiento',
      'PPU',
    ]);
    expect(titulos).toHaveLength(46);
    const valores = hoja?.getRow(2).values as unknown[];
    expect(valores.slice(1, 7)).toEqual([
      'Banco',
      '07/04/2025',
      'Transferencia',
      '100',
      'ALZADO',
      'BCDF12-9',
    ]);
    expect(valores[20]).toBe('Calle 12');
    expect(valores[36]).toBe('unalinea');
    expect(valores[37]).toBe('UF 1,50');
    expect(valores[38]).toBe('$ 12.500');
    expect(hoja?.rowCount).toBe(5);

    expect(ctx.fake.calls.find((c) => c.proc === 'spListaArchivosDVD')?.inputs).toEqual({
      TipoSolicitudID: 'T',
      ClienteID: 2,
      Mes: 4,
      anoProceso: 2025,
      CorrelativoInicio: -1,
      CorrelativoFin: -1,
      NroOperacion: -1,
    });
  });

  it('answers a ZIP token with the PDFs that exist, once each', async () => {
    const res = await request(ctx.app)
      .post('/api/genera-dvd/zip')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...FILTROS, ano: '-1', correlativoInicio: '7', nroOperacion: '100' });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      registros: 4,
      archivos: 2,
      descarga: {
        url: `${testEnv.FILE_API_URL}/zip`,
        token: 'zip:PDF_Transferencia_4_Todos.zip:2',
      },
    });
    expect(ctx.archivos.lotes).toEqual([
      {
        lote: {
          carpeta: 'Zeta',
          nombres: ['TBCDF12.pdf', 'TKLMN34.pdf'],
          nombreZip: 'PDF_Transferencia_4_Todos.zip',
        },
        segundos: testEnv.FILE_URL_TTL_SECONDS,
      },
    ]);
    // Without a final number, the initial one alone.
    expect(ctx.fake.calls.find((c) => c.proc === 'spListaArchivosDVD')?.inputs).toMatchObject({
      anoProceso: -1,
      CorrelativoInicio: 7,
      CorrelativoFin: 7,
      NroOperacion: 100,
    });
  });

  it('answers no download when no PDF exists', async () => {
    ctx = setup(fakeArchivos([]));
    const res = await request(ctx.app)
      .post('/api/genera-dvd/zip')
      .set(CSRF)
      .set('Cookie', await sesion(ctx, '11.111.111-1'))
      .send(FILTROS);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ registros: 4, archivos: 0, descarga: null });
    expect(ctx.archivos.lotes).toHaveLength(0);
  });

  it('answers 404 when the listing is empty', async () => {
    const cookie = await sesion(ctx);
    const excel = await request(ctx.app)
      .get('/api/genera-dvd/excel')
      .query({ ...FILTROS, producto: 'P' })
      .set('Cookie', cookie);
    expect(excel.status).toBe(404);
    const zip = await request(ctx.app)
      .post('/api/genera-dvd/zip')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...FILTROS, producto: 'A' });
    expect(zip.status).toBe(404);
    expect(ctx.archivos.calls).toHaveLength(0);
  });

  it('rejects wrong filters, profile 4 and a session without client', async () => {
    const cookie = await sesion(ctx);
    for (const query of [
      { ...FILTROS, producto: '' },
      { ...FILTROS, producto: 'C' },
      { ...FILTROS, mes: '13' },
      { ...FILTROS, ano: '2007' },
      { ...FILTROS, correlativoFin: '3' },
      { ...FILTROS, correlativoInicio: '5', correlativoFin: '3' },
      { ...FILTROS, correlativoInicio: '40000' },
      { ...FILTROS, nroOperacion: '12a' },
      { ...FILTROS, otro: 'x' },
    ]) {
      const res = await request(ctx.app)
        .get('/api/genera-dvd/excel')
        .query(query)
        .set('Cookie', cookie);
      expect(res.status, JSON.stringify(query)).toBe(400);
    }
    const perfil4 = await request(ctx.app)
      .post('/api/genera-dvd/zip')
      .set(CSRF)
      .set('Cookie', await sesion(ctx, '44.444.444-4'))
      .send(FILTROS);
    expect(perfil4.status).toBe(403);
    const sinCliente = await request(ctx.app)
      .post('/api/genera-dvd/zip')
      .set(CSRF)
      .set('Cookie', await login(ctx, '11.111.111-1'))
      .send(FILTROS);
    expect(sinCliente.status).toBe(409);
    expect(ctx.fake.calls.some((c) => c.proc === 'spListaArchivosDVD')).toBe(false);
  });
});

describe('columnasDvd', () => {
  const ingreso = new Date(Date.UTC(2025, 0, 2));
  const recepcion = new Date(Date.UTC(2025, 0, 1));
  const datos = fila({
    Oficina: 'OFICINA',
    FechaIngresoRNVM: ingreso,
    FechaRecepcionBanco: recepcion,
    FechaDocumento: new Date(Date.UTC(2025, 0, 3)),
    LugarDocumento: 'LUGAR',
    RutAdquirente: 'RUT-ADQ',
    NroPuertas: 4,
    NroAsientos: 5,
    PesoBruto: 1800,
    UnidadPeso: 'KG',
    NroSolicitudRNVM: 777,
    ObservacionID: 1,
    Comentario2: 'COMENTARIO',
    TieneInscripcionOriginal2: true,
    RutMeroTenedor: 'RUT-MT',
    NombreRazonSocialMeroTenedor: 'NOMBRE-MT',
    TituloMeraTenencia: 'TITULO',
    CorrelativoEntrega: 9,
    FechaDigitado: new Date(Date.UTC(2025, 0, 4)),
  }) as unknown as FilaDvd;

  it.each([
    [
      'P',
      {
        Oficina: 'OFICINA',
        'Fecha Ingreso RNVM': '02/01/2025',
        'Fecha Factura': '03/01/2025',
        'Lugar Factura': 'LUGAR',
        'Rut Adquirente': 'RUT-ADQ',
        Puertas: '4',
        Asientos: '5',
        PBV: '1800',
        'Unidad de Peso': 'KG',
        'Nro.Entrega': '9',
      },
    ],
    [
      'R',
      {
        'N°Solicitud Reingreso': '777',
        'Fecha Solicitud Reingreso': '02/01/2025',
        'Oficina Reingreso': 'OFICINA',
      },
    ],
    [
      'A',
      {
        'Fecha Ingreso RNVM': '02/01/2025',
        'Fecha Recepcion Banco': '01/01/2025',
        'Observacion Entrega': 'Alzamiento',
        Observaciones: 'COMENTARIO',
        'Inscripción Original': 'SI',
        'Copia Contrato Leasing': 'NO',
      },
    ],
    [
      'D',
      {
        'Rut Mero Tenedor': 'RUT-MT',
        'Nombre/Razón Soc.Mero Tenedor': 'NOMBRE-MT',
        'Titulo Mera Tenencia': 'TITULO',
        'Nro Entrega Formulario y TXT': '9',
        'Fecha Digitado': '04/01/2025',
        Observaciones: 'COMENTARIO',
      },
    ],
  ] as const)('puts each value under its title (%s)', (producto, esperado) => {
    const columnas = columnasDvd(producto).map((c) => [c.titulo, c.valor(datos)] as const);
    expect(Object.fromEntries(columnas)).toMatchObject(esperado);
  });
});
