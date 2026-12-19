import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { filaPrimeraInscripcion } from './primera-inscripcion.repository.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const vacia = Object.fromEntries(Object.keys(filaPrimeraInscripcion.shape).map((k) => [k, null]));

function fila(extra: Record<string, unknown> = {}) {
  return {
    ...vacia,
    MaestroID: 80,
    PPU: 'BCDF12',
    PPUDV: '9',
    NroOperacion: 'OP1',
    NroFactura: 1234,
    TieneFacturaOriginal: true,
    TieneInscripcionOriginal: false,
    TieneCopias: false,
    TieneNroPlaca: false,
    TieneListadoPI: false,
    chkPlacas: true,
    NroPlacas: 2,
    MarcaID: 3,
    ModeloID: 9,
    NroMotor: 'M1',
    NroChasis: 'CH1',
    NroVIN: 'V1',
    FechaDocumento: '05/01/2015',
    ValorTramita: 0.3,
    ValorTAG: null,
    NombresAdquirente: 'OCULTO',
    CodigoDespachoCorreo: 'COD-PLACA',
    RutAdquirente: null,
    Contacto: null,
    AnoFiltro: 2024,
    ...extra,
  };
}

const despacho = (id: number, extra: Record<string, unknown> = {}) => ({
  MaestroDocumentoID: id,
  Origen: 'BANCO',
  Placas: true,
  Tag: true,
  Padron: false,
  Certificados: false,
  SOAP: false,
  SolicitaDespacho: false,
  ImprimirEntrega: false,
  EstadoEntrega: false,
  PDFEntrega: 'E.pdf',
  Observaciones: 'leida',
  FechaRecepcionBanco: '01/01/1900',
  FechaEntregaCorreo: '02/03/2024',
  CodigoDespachoCorreo: 'X1',
  FechaRecepcionCHXP: null,
  FechaEntregaChilexpress: null,
  CodigoDespachoCHXP: null,
  PDFEntregaCHXP: null,
  ...extra,
});

function setup(archivos = fakeArchivos()) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spTraeDatosPrimeraInscripcion_v2: ({ MaestroID, PPU, NroFactura }) => {
      if (MaestroID === 80 || MaestroID === 81) return [fila({ MaestroID })];
      if (PPU === 'BCDF12') return [fila()];
      if (NroFactura === 99) return [fila(), fila({ MaestroID: 82 })];
      return [];
    },
    spSelectDespacho: ({ NroDespacho }) =>
      NroDespacho === 1 ? [despacho(501)] : [despacho(502, { Placas: false, Padron: true })],
    spDatosCargaDespacho: () => [
      {
        NombreRazonSocialCliente: 'CLIENTE CARGA',
        Direccion: 'AV 1',
        Comuna: 'SANTIAGO',
        Ciudad: 'SANTIAGO',
        Contacto: 'JUAN',
        TelefonoContacto: '555',
        EmailContacto: 'a@b.cl',
      },
    ],
    spSELValidaMotor: () => [
      { Cliente: 'OTRO', NroFactura: 7, NroChasis: 'CH1', nroVin: 'V9', NroOperacion: 'OP7' },
    ],
    spSELValidaChasis: () => [],
    spGetDatosCliente: () => [
      {
        RutCliente: '3-5',
        Cliente: 'Zeta S.A.',
        Direccion: 'CALLE',
        Numero: '10',
        Complemento: null,
        Comuna: 'SANTIAGO',
        Ciudad: 'SANTIAGO',
      },
    ],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Primera Inscripción' }],
    spInsertPrimeraInscripcion: ({ MaestroID }) => ({
      output: { Status: Number(MaestroID) < 0 ? 81 : MaestroID },
    }),
    spInsertDespacho: () => ({ output: { status: 1 } }),
    spDeletePrimeraInscripcion: () => ({ output: { Status: 200 } }),
    spBuscaCodigoCIT: () => [{ MarcaID: 3, ModeloID: 9, TipoVehiculoID: 1, CARGA: 0, ASIENTOS: 5 }],
    spTraeUltimaDireccionCliente_v2: () => [
      {
        RAZONSOCIAL: ' EMPRESA ',
        DIRECCION: 'CALLE 2',
        NUMERO: '20',
        COMPLEMENTO: null,
        COMUNA: 'NUNOA',
        CIUDAD: 'SANTIAGO',
      },
    ],
    spSelDatosPersona: () => [
      {
        chkRUT: true,
        chkCI: false,
        chkEC: null,
        RutRepresentanteLegal: '5-5',
        NombreRazonSocial: ['EMPRESA', 'REPRESENTANTE'],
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
const URL = '/api/primera-inscripcion';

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

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const bloque = { observaciones: 'nueva', solicitaDespacho: true, origen: 'CAMBIO', soap: true };
const datos = {
  anoFiltro: 2024,
  ppu: 'ghjk34',
  valorTramita: '0,3',
  nroPlacas: '2',
  despachos: [bloque, bloque, bloque],
};

describe('primera inscripcion API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('opens the only match of the filter as the ASP shows it', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/buscar?ppu=bcdf12`)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      varias: false,
      productos: ['Primera Inscripción'],
      ficha: {
        primeraInscripcion: {
          id: 80,
          nroFactura: '1234',
          valorTramita: '0,3',
          valorServicioTag: '0',
          oficina: 'ALAMEDA',
          // Empty adquirente → the client; empty contacto → the bank load.
          rut: '3-5',
          razonSocial: 'Zeta S.A.',
          razonSocialCliente: 'CLIENTE CARGA',
          contacto: 'JUAN',
          codigoDespachoCorreo: 'COD-PLACA',
          pdf: 'BCDF12.pdf',
        },
        avisos: {
          f88: true,
          duplicados: [
            'Ya existe el Nro.Motor en OTRO en la Factura :7 Nro Operacion :OP7',
            'Ademas el Nro. de Chasis se repite',
          ],
        },
      },
    });
    const despachos = res.body.ficha.primeraInscripcion.despachos as Record<string, unknown>[];
    expect(despachos).toHaveLength(3);
    expect(despachos[0]).toMatchObject({
      placas: true,
      fechaRecepcion: '',
      fechaEntrega: '02/03/2024',
    });
    // Block 3 reads despacho 2, as the ASP.
    expect(despachos[2]).toMatchObject({ placas: false, padron: true });
    expect(llamadas(ctx, 'spSelectDespacho').map((c) => c.inputs.NroDespacho)).toEqual([
      1, 2, 2, 2,
    ]);
  });

  it('with several matches asks for the RUT and opens nothing', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/buscar?factura=99`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toEqual({ ficha: null, varias: true, productos: [] });
  });

  it('rejects a search without filter', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/buscar`)
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(400);
  });

  it('proposes the values of the ASP for a new one', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/nueva`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      id: null,
      nroPlacas: '2',
      oficina: 'ALAMEDA',
      valorInscripcion: '62860',
      valorTramita: '0,3',
      chkPlacas: true,
      solicitudPrimera: true,
      rut: '3-5',
    });
  });

  it('creates a new one and saves the four despachos as the ASP', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(201);
    const [insert] = llamadas(ctx, 'spInsertPrimeraInscripcion');
    expect(insert?.inputs).toMatchObject({
      MaestroID: -1,
      ClienteID: 2,
      PPU: 'GHJK34',
      TipoSolicitudID: 'P',
      LimitacionID: 'NN',
      URLPdf: 'GHJK34.pdf',
      valorTramita: 0.3,
      NroPlacas: 2,
      NombresAdquirente: null,
      ObservacionCorreoPadronID: -1,
    });
    const despachos = llamadas(ctx, 'spInsertDespacho').map((c) => c.inputs);
    expect(despachos.map((d) => [d.NroDespacho, d.MaestroDocumentoID, d.MaestroID])).toEqual([
      [1, 501, 81],
      [2, 502, 81],
      [3, 502, 81],
      [4, 502, 81],
    ]);
    // Block 1 edits origen and products; block 2 keeps what it read; block 4 has no fields.
    expect(despachos[0]).toMatchObject({ Origen: 'CAMBIO', SOAP: true, Observaciones: 'nueva' });
    expect(despachos[1]).toMatchObject({ Origen: 'BANCO', SOAP: false, Observaciones: 'nueva' });
    expect(despachos[3]).toMatchObject({
      Origen: 'BANCO',
      Padron: true,
      SolicitaDespacho: false,
      Observaciones: 'leida',
      PDFEntrega: 'E.pdf',
      FechaEntregaCorreo: '02/03/2024',
    });
  });

  it('does not create a plate the client already has', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });
    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertPrimeraInscripcion')).toHaveLength(0);
  });

  it('modifies keeping the fields the screen does not have', async () => {
    const res = await request(ctx.app)
      .put(`${URL}/80`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);
    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spInsertPrimeraInscripcion')[0]?.inputs).toMatchObject({
      MaestroID: 80,
      NombresAdquirente: 'OCULTO',
      TieneFacturaOriginal: true,
      CodigoDespachoCorreo: 'COD-PLACA',
    });
  });

  it('answers 404 for a record of another client', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put(`${URL}/999`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send(datos);
    const del = await request(ctx.app).delete(`${URL}/999`).set(CSRF).set('Cookie', cookie);
    expect([put.status, del.status]).toEqual([404, 404]);
    expect(llamadas(ctx, 'spDeletePrimeraInscripcion')).toHaveLength(0);
  });

  it('deletes a record of the client', async () => {
    const res = await request(ctx.app)
      .delete(`${URL}/80`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(204);
    expect(llamadas(ctx, 'spDeletePrimeraInscripcion')[0]?.inputs).toEqual({ MaestroID: 80 });
  });

  it('looks up the CIT code and the client by RUT', async () => {
    const cookie = await sesion(ctx);
    const cit = await request(ctx.app).get(`${URL}/cit/ABC`).set('Cookie', cookie);
    const rut = await request(ctx.app).get(`${URL}/cliente-rut/3-5`).set('Cookie', cookie);
    expect(cit.body).toEqual({
      marcaId: 3,
      modeloId: 9,
      tipoVehiculoId: 1,
      carga: null,
      asientos: '5',
    });
    expect(rut.body).toMatchObject({
      razonSocialCliente: 'EMPRESA',
      comunaCliente: 'NUNOA',
      persona: {
        chkRut: true,
        chkCi: false,
        chkEc: false,
        rutRepresentanteLegal: '5-5',
        nombreRepresentanteLegal: 'REPRESENTANTE',
      },
    });
  });

  it('is not available to profile 4', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/nueva`)
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('links the PDF of the plate, the TAG one and the delivery one, as the ASP names them', async () => {
    const ctx = setup(fakeArchivos(['zeta/bcdf12.pdf', 'zeta/pop1.pdf', 'zeta/cod-placa.pdf']));
    const res = await request(ctx.app)
      .get('/api/primera-inscripcion/80/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.pdf).toMatchObject({ nombre: 'BCDF12.pdf' });
    expect(res.body.pdfTag).toMatchObject({ nombre: 'POP1.pdf' });
    expect(res.body.pdfEntrega).toMatchObject({ nombre: 'COD-PLACA.pdf' });
    expect(ctx.archivos.calls[0]?.map((a) => a.nombre)).toEqual([
      'PBCDF12.pdf',
      'BCDF12.pdf',
      'POP1.pdf',
      'COD-PLACA.pdf',
    ]);
    const ajena = await request(ctx.app)
      .get('/api/primera-inscripcion/999/archivos')
      .set('Cookie', await sesion(ctx));
    expect(ajena.status).toBe(404);
  });
});
