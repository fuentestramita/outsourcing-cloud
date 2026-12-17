import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function filaDatos(extra: Record<string, unknown> = {}) {
  return {
    DesdeTransferencia: false,
    MaestroID: 90,
    PPU: 'BCDF12',
    PPUDV: '9',
    NroDocumento: 555,
    RutPropietarioActual: '11.111.111-1',
    NombreRazonSocialPropietarioActual: null,
    TituloMeraTenenciaID: 2,
    CalidadMeraTenenciaID: 1,
    RutMeroTenedor: '22.222.222-2',
    NombreRazonSocialMeroTenedor: 'TENEDOR',
    RutSolicitante: null,
    TelefonoSolicitante: '22223333',
    TipoDocumentoID: 1,
    NaturalezaDocumentoID: 3,
    FechaDocumento: '01/02/2024',
    LugarDocumentoID: 13,
    AutorizanteDocumentoID: 7,
    Tribunal: 'PRIMER JUZGADO',
    AnoCausa: 2023,
    FechaIngresoRNVM: '02/02/2024',
    Folio: 44,
    EstadoRNVMID: 3,
    FechaRecepcionBanco: '31/01/2024',
    Comentario: 'Nota',
    URLPdf: 'BCDF12.pdf',
    FechaAnotacion: '05/02/2024',
    NroOperacion: 'OP1',
    Origen: 'BANCO',
    EnviadoRegistro: false,
    CorrelativoEntrega: 12,
    FechaDigitado: '06/02/2024',
    EnviarRegistro: true,
    ReenviarLimbo: true,
    ObservacionesLimbo: '1',
    AnoFiltro: 2024,
    ...extra,
  };
}

function setup(archivos = fakeArchivos()) {
  const guardados = ['BCDF12'];
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spTraeDatosReingresoMeraTenencia_v2: ({ PPU }) => {
      if (guardados.includes(String(PPU))) return [filaDatos({ PPU })];
      if (PPU === 'TRAN99') {
        return [
          filaDatos({
            PPU,
            DesdeTransferencia: true,
            MaestroID: -1,
            NombreRazonSocialMeroTenedor: null,
            Tribunal: null,
            AnoCausa: null,
            EstadoRNVMID: null,
            URLPdf: null,
          }),
        ];
      }
      return [];
    },
    spGetDatosCliente: () => [
      {
        RutCliente: ' 3-5 ',
        Cliente: 'Zeta S.A.',
        Direccion: 'CALLE',
        Numero: '10',
        Complemento: null,
        Comuna: 'SANTIAGO',
        Ciudad: 'SANTIAGO',
      },
    ],
    spInsertReingresoMeraTenencia: ({ MaestroID, PPU }) => {
      guardados.push(String(PPU));
      return { output: { Status: MaestroID === -1 ? 91 : MaestroID } };
    },
    spDeleteTransferencia: ({ MaestroID }) => ({ output: { Status: MaestroID } }),
    spListaEstados: () => [{ EstadoID: 3, Estado: 'EN PROCESO' }],
    spObervacionesLimbo: () => [{ ObservacionLimboID: 1, Observacion: 'SIN TIMBRE' }],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Reingreso Mera Tenencia' }],
    spListaTituloMeraTenencia: () => [{ TituloMeraTenenciaID: 2, TituloMeraTenencia: 'LEASING ' }],
    spCalidadMeroTenedor: () => [{ CalidadMeroTenedorID: 1, CalidadMeroTenedor: 'ARRENDATARIO' }],
    spListaTipoDocumentos: () => [{ TipoDocumentoID: 1, TipoDocumento: 'PRIVADO' }],
    spNaturalezaDocumento: () => [{ NaturalezaDocID: 3, NaturalezaDoc: 'CONTRATO' }],
    spListaNotarios: () => [{ NotarioID: 7, Notario: 'NOTARIO' }],
    spCMBCiudades: () => [{ Texto: 'SANTIAGO', Valor: 13 }],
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
const URL = '/api/reingreso-mera-tenencia';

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

const datos = {
  anoFiltro: 2024,
  ppu: 'ghjk34',
  rutMeroTenedor: '222222222',
  tituloMeraTenenciaId: 2,
  lugarDocumentoId: 13,
  fechaDocumento: '01/02/2024',
  estadoId: 3,
  fechaAnotacion: '05/02/2024',
  observacionesLimbo: [1],
  enviarRegistro: true,
};

describe('reingreso mera tenencia API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('finds the Reingreso MT of the client by plate', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/bcdf12`)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      desdeTransferencia: false,
      productos: ['Reingreso Mera Tenencia'],
      reingreso: {
        id: 90,
        ppu: 'BCDF12',
        razonSocialPropietario: 'Zeta S.A.',
        nroDocumento: '555',
        lugarDocumentoId: 13,
        notarioId: 7,
        tribunal: 'PRIMER JUZGADO',
        anoCausa: '2023',
        rutSolicitante: '',
        fechaDigitado: '06/02/2024',
        enviarRegistro: true,
      },
    });
    expect(llamadas(ctx, 'spTraeDatosReingresoMeraTenencia_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      PPU: 'BCDF12',
    });
  });

  it('without a Reingreso MT, gives the data of the Transferencia as a new one', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/TRAN99`)
      .set('Cookie', await sesion(ctx));

    expect(res.body).toMatchObject({
      desdeTransferencia: true,
      reingreso: { id: null, ppu: 'TRAN99', estadoId: null, nroOperacion: 'OP1' },
    });
  });

  it('needs the permission', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/BCDF12`)
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('returns the lists of the form', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/catalogos`)
      .set('Cookie', await sesion(ctx));

    expect(res.body).toMatchObject({
      titulos: [{ id: 2, nombre: 'LEASING' }],
      calidades: [{ id: 1, nombre: 'ARRENDATARIO' }],
      tiposDocumento: [{ id: 1, nombre: 'PRIVADO' }],
      naturalezas: [{ id: 3, nombre: 'CONTRATO' }],
      notarios: [{ id: 7, nombre: 'NOTARIO' }],
      ciudades: [{ id: 13, nombre: 'SANTIAGO' }],
      estados: [{ id: 3, nombre: 'EN PROCESO' }],
      observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
    });
  });

  it('creates one with the data of the client as propietario and empty values as null', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      MaestroID: -1,
      TipoSolicitudID: 'D',
      PPU: 'GHJK34',
      RutPropietarioActual: '3-5',
      NombreRazonSocialPropietarioActual: 'Zeta S.A.',
      DireccionPropietarioActual: 'CALLE',
      ComplementoDireccionPropietarioActual: null,
      RutMeroTenedor: '22.222.222-2',
      NombreRazonSocialMeroTenedor: null,
      RutSolicitante: null,
      TituloMeraTenenciaID: 2,
      CalidadMeraTenenciaID: -1,
      AutorizanteDocumentoID: -1,
      LugarDocumentoID: '13',
      Tribunal: null,
      AnoCausa: null,
      EstadoRNVMID: 3,
      FechaAnotacion: '05/02/2024',
      FechaIngresoRNVM: null,
      URLPdf: 'GHJK34.pdf',
      EnviarRegistro: true,
      EnviadoRegistro: false,
      ReenviarLimbo: null,
      ObservacionesLimbo: '1',
      cboAnoFiltro: 2024,
    });
  });

  it('rejects a new one when the client already has that plate', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12' });

    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')).toHaveLength(0);
  });

  it('creates one from the data of the Transferencia', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'TRAN99' });

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')[0]?.inputs).toMatchObject({
      MaestroID: -1,
    });
  });

  it('modifies keeping the fields the screen does not edit, and deletes', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put(`${URL}/BCDF12`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'BCDF12', rutPropietario: '11111111-1' });
    const del = await request(ctx.app).delete(`${URL}/BCDF12`).set(CSRF).set('Cookie', cookie);

    expect(put.status).toBe(200);
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')[0]?.inputs).toMatchObject({
      MaestroID: 90,
      RutPropietarioActual: '11.111.111-1',
      NombreRazonSocialMeroTenedor: 'TENEDOR',
      Tribunal: 'PRIMER JUZGADO',
      AnoCausa: 2023,
      ReenviarLimbo: true,
    });
    expect(del.status).toBe(204);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 90,
    });
  });

  it('answers 404 for a plate without Reingreso MT, also when it has a Transferencia', async () => {
    const del = await request(ctx.app)
      .delete(`${URL}/TRAN99`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx));

    expect(del.status).toBe(404);
    expect(llamadas(ctx, 'spDeleteTransferencia')).toHaveLength(0);
  });

  it('validates the data', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({
        ...datos,
        rutSolicitante: '12.345.678-0',
        telefonoSolicitante: '9'.repeat(21),
        fechaDocumento: '32/01/2024',
        folio: 'x',
      });

    expect(res.status).toBe(400);
    const paths = (res.body.error.details as { path: string }[]).map((d) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining(['body.telefonoSolicitante', 'body.fechaDocumento', 'body.folio']),
    );
  });

  it('links the PDF "D<ppu>.pdf", or else "<ppu>.pdf", of the client folder', async () => {
    const ctx = setup(fakeArchivos(['zeta/dbcdf12.pdf', 'zeta/bcdf12.pdf']));
    const res = await request(ctx.app)
      .get('/api/reingreso-mera-tenencia/BCDF12/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.pdf).toMatchObject({ nombre: 'DBCDF12.pdf' });
  });
});
