import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';
import { filaTransferencia } from './transferencia.repository.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const vacia = Object.fromEntries(Object.keys(filaTransferencia.shape).map((k) => [k, null]));

function fila(extra: Record<string, unknown> = {}) {
  return {
    ...vacia,
    DesdePrimeraInscripcion: false,
    MaestroID: 70,
    PPU: 'BCDF12',
    PPUDV: '9',
    NroOperacion: 'OP1',
    NroFactura: 1234,
    EstaEntregado: true,
    ReenviarLimbo: true,
    RutAdquirente: '8-8',
    NombreRazonSocialAdquirente: 'COMPRADOR',
    DireccionAdquirente: null,
    RazonSocialCliente: 'CLIENTE ROW',
    DomicilioCliente: 'DOMICILIO ROW',
    ComunaCliente: 'PROVIDENCIA',
    CiudadAdquirente: 'SANTIAGO',
    PrecioVenta: 1000000,
    Oficina: 'VITACURA',
    FechaSolicitudRNVM: '02/02/2024',
    ValorTramita: 0.3,
    ValorAlzamientoTransferencia: 3330,
    FotoCopiaRutBanco: false,
    chkRut: true,
    chkEC: false,
    MeraTenencia: null,
    EstadoAlzamiento: 'Ingresada',
    Contacto: 'PEDRO',
    TelefonoContacto: '777',
    ObservacionesLimbo: '1, 3',
    AnoFiltro: 2024,
    ...extra,
  };
}

function setup(archivos = fakeArchivos()) {
  let guardada = false;
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spTraeDatosTransferencia_v2: ({ PPU, TipoSolicitudID }) => {
      if (TipoSolicitudID === 'B') {
        if (PPU !== 'TRBB01' && !(PPU === 'GHJK34' && guardada)) return [];
        return [fila({ PPU, MaestroID: 80, Origen: null, RazonSocialCliente: 'CLIENTE ROW' })];
      }
      if (PPU === 'BCDF12') return [fila()];
      if (PPU === 'GHJK34' && guardada) return [fila({ PPU: 'GHJK34', MaestroID: 71 })];
      if (PPU === 'BANC01') return [fila({ PPU: 'BANC01', RutAdquirente: '3-5', Contacto: null })];
      if (PPU === 'PRIM01') {
        return [
          fila({
            DesdePrimeraInscripcion: true,
            MaestroID: -1,
            PPU: 'PRIM01',
            RutAdquirente: null,
            NombreRazonSocialAdquirente: null,
          }),
        ];
      }
      return [];
    },
    spDatosCargaDespacho: () => [
      {
        RutCliente: '9-9',
        NombreRazonSocialCliente: 'CLIENTE CARGA',
        Direccion: 'AV 1',
        Comuna: 'SANTIAGO',
        Ciudad: 'SANTIAGO',
        Contacto: 'JUAN',
        TelefonoContacto: '555',
        EmailContacto: 'a@b.cl',
      },
    ],
    spGetDatosCliente: () => [
      {
        RutCliente: '3-5',
        Cliente: 'Zeta S.A.',
        Direccion: 'CALLE',
        Numero: '10',
        Complemento: 'OF 2',
        Comuna: 'SANTIAGO',
        Ciudad: 'SANTIAGO',
      },
    ],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Transferencia' }],
    spInsertTransferenciaBanco: () => {
      guardada = true;
      return { output: { Status: 71 } };
    },
    spExisteAlzamiento: ({ PPU }) => (PPU === 'BCDF12' ? [{ MaestroID: 90 }] : []),
    spInsertAlzamiento: () => ({ output: { Status: 91 } }),
    spDeleteTransferencia: () => ({ output: { Status: 1 } }),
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
const URL = '/api/transferencia';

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

const datos = { anoFiltro: 2024, ppu: 'ghjk34', valorTramita: '0,3', alzamiento: true };

describe('transferencia-banco API (type "B")', () => {
  const BANCO = '/api/transferencia-banco';
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('opens the "B" with the client as Propietario Actual and the stored Adquirente', async () => {
    const res = await request(ctx.app)
      .get(`${BANCO}/TRBB01`)
      .set('Cookie', await sesion(ctx));
    expect(res.body.transferencia).toMatchObject({
      id: 80,
      aBanco: true,
      rutPropietarioActual: '3-5',
      razonSocialPropietarioActual: 'Zeta S.A.',
      complementoPropietarioActual: 'OF 2',
      razonSocialAdquirente: 'COMPRADOR',
      direccionAdquirente: '',
    });
    // A "T" is not a Transferencia a Banco.
    const otra = await request(ctx.app)
      .get(`${BANCO}/BCDF12`)
      .set('Cookie', await sesion(ctx));
    expect(otra.body.transferencia).toBeNull();
  });

  it('proposes the values of frmTransferenciaBanco.asp', async () => {
    const res = await request(ctx.app)
      .get(`${BANCO}/formulario-nuevo`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      aBanco: true,
      notarioId: 102,
      valorTramita: '0,7',
      valorNotaria: '2000',
      valorTransferencia: '21330',
      valorCav: '1680',
      emisorDocumento: 'Zeta S.A.',
      rutAdquirente: '3-5',
      direccionAdquirente: 'CALLE',
    });
  });

  it('creates, modifies and deletes only records "B"', async () => {
    const cookie = await sesion(ctx);
    const post = await request(ctx.app).post(BANCO).set(CSRF).set('Cookie', cookie).send(datos);
    expect(post.status).toBe(201);
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')[0]?.inputs).toMatchObject({
      MaestroID: -1,
      TipoSolicitudID: 'B',
      ComplementoDireccionPropietarioActual: 'OF 2',
    });
    const put = await request(ctx.app)
      .put(`${BANCO}/TRBB01`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'TRBB01' });
    expect(put.status).toBe(200);
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')[1]?.inputs).toMatchObject({
      MaestroID: 80,
      TipoSolicitudID: 'B',
    });
    const del = await request(ctx.app).delete(`${BANCO}/BCDF12`).set(CSRF).set('Cookie', cookie);
    expect(del.status).toBe(404);
  });

  it('does not create one over a "T" of the client: the procedure would convert it', async () => {
    const res = await request(ctx.app)
      .post(BANCO)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });
    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')).toHaveLength(0);
  });
});

describe('transferencia API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('opens the Transferencia of the plate as the ASP shows it', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/bcdf12`)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      desdePrimeraInscripcion: false,
      productos: ['Transferencia'],
      transferencia: {
        id: 70,
        aBanco: false,
        nroFactura: '1234',
        valorTramita: '0,3',
        alzamiento: true,
        observacionesLimbo: [1, 3],
        oficina: 'VITACURA',
        precioVenta: '1000000',
        // Transfer to a client without Cesión: Razón Social del Cliente and its address.
        razonSocialAdquirente: 'CLIENTE ROW',
        direccionAdquirente: 'DOMICILIO ROW',
        comunaAdquirente: 'PROVIDENCIA',
        ciudadAdquirente: 'SANTIAGO',
        // Empty Propietario Actual: its address is the client's, the RUT stays empty.
        rutPropietarioActual: '',
        direccionPropietarioActual: 'CALLE',
        complementoPropietarioActual: 'OF 2',
        fotocopiaRutBanco: false,
        chkRut: true,
        chkEc: false,
        meraTenencia: true,
        contacto: 'PEDRO',
        estadoAlzamiento: 'Ingresada',
        pdf: 'BCDF12.pdf',
      },
    });
  });

  it('shows a transfer to the bank with the client data and the bank load', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/BANC01`)
      .set('Cookie', await sesion(ctx));
    expect(res.body.transferencia).toMatchObject({
      aBanco: true,
      rutPropietarioActual: '3-5',
      razonSocialPropietarioActual: 'Zeta S.A.',
      razonSocialAdquirente: 'COMPRADOR',
      rutCliente: '9-9',
      razonSocialCliente: 'CLIENTE CARGA',
      contacto: 'JUAN',
      emailContacto: 'a@b.cl',
    });
  });

  it('fills a new one with the Primera Inscripción of the plate', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/PRIM01`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      desdePrimeraInscripcion: true,
      transferencia: { id: null, ppu: 'PRIM01', oficina: '', precioVenta: '', fechaSolicitud: '' },
    });
  });

  it('proposes the values of the ASP for a new one', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/formulario-nuevo`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      id: null,
      notarioId: 247,
      valorTramita: '0,3',
      valorTransferencia: '27540',
      valorCav: '1680',
      alzamiento: true,
      entOficinaSolicitudMt: 'ALAMEDA',
      fotocopiaRutBanco: true,
      cesionDerechos: false,
      meraTenencia: true,
      propietarioActual: '3-5',
      rutPropietarioActual: '',
    });
  });

  it('creates one, fills the empty Propietario Actual and creates its Alzamiento', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 71, ppu: 'GHJK34' });
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')[0]?.inputs).toMatchObject({
      MaestroID: -1,
      ClienteID: 2,
      PPU: 'GHJK34',
      TipoSolicitudID: 'T',
      LimitacionID: 'NN',
      URLPdf: 'GHJK34.pdf',
      ValorTramita: 0.3,
      ValorAlzamientoTransferencia: 3330,
      ValordespachoCorreo: 0,
      EstadoRNVMID: -1,
      NotarioID: -1,
      ObservacionCorreoID: -1,
      RutPropietarioActual: '3-5',
      DireccionPropietarioActual: 'CALLE',
      ComplementoDireccionPropietarioActual: null,
      PropietarioActual: '3-5',
      EstaEntregado: false,
    });
    expect(llamadas(ctx, 'spInsertAlzamiento')[0]?.inputs).toMatchObject({
      MaestroID: -1,
      TipoSolicitudID: 'A',
      PPU: 'GHJK34',
      EstadoRNVMID: 6,
      ValorNotaria: -1,
      PDF: null,
    });
  });

  it('modifies keeping what the screen does not have and does not repeat the Alzamiento', async () => {
    const res = await request(ctx.app)
      .put(`${URL}/BCDF12`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });
    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')[0]?.inputs).toMatchObject({
      MaestroID: 70,
      EstaEntregado: true,
      ReenviarLimbo: true,
    });
    expect(llamadas(ctx, 'spInsertAlzamiento')).toHaveLength(0);
  });

  it('does not create a plate the client already has', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });
    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertTransferenciaBanco')).toHaveLength(0);
  });

  it('answers 404 for a plate without Transferencia', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put(`${URL}/PRIM01`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'PRIM01' });
    const del = await request(ctx.app).delete(`${URL}/ZZZZ00`).set(CSRF).set('Cookie', cookie);
    expect([put.status, del.status]).toEqual([404, 404]);
    expect(llamadas(ctx, 'spDeleteTransferencia')).toHaveLength(0);
  });

  it('deletes the Transferencia of the client', async () => {
    const res = await request(ctx.app)
      .delete(`${URL}/BCDF12`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(204);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 70,
    });
  });

  it('looks up the address of a RUT', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/direccion/3-5`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toEqual({
      razonSocial: 'EMPRESA',
      direccion: 'CALLE 2',
      numero: '20',
      complemento: null,
      comuna: 'NUNOA',
      ciudad: 'SANTIAGO',
    });
  });

  it('is not available to profile 4', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/formulario-nuevo`)
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('links the PDF "T<ppu>.pdf", or else "<ppu>.pdf", and the delivery one', async () => {
    const ctx = setup(fakeArchivos(['zeta/tbcdf12.pdf']));
    const res = await request(ctx.app)
      .get('/api/transferencia/BCDF12/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.pdf).toMatchObject({ nombre: 'TBCDF12.pdf' });
    expect(res.body).toHaveProperty('pdfEntrega', null);
    const prima = await request(ctx.app)
      .get('/api/transferencia/PRIM01/archivos')
      .set('Cookie', await sesion(ctx));
    // Only a saved Transferencia (not the data of its Primera Inscripción).
    expect(prima.status).toBe(404);
  });
});
