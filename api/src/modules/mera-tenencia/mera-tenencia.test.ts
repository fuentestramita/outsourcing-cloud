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
    DesdePrimera: false,
    MaestroID: 70,
    PPU: 'BCDF12',
    PPUDV: '9',
    NroDocumento: 555,
    RutPropietarioActual: '3-5',
    NombreRazonSocialPropietarioActual: 'Zeta S.A.',
    TituloMeraTenenciaID: 0,
    CalidadMeraTenenciaID: 2,
    RutMeroTenedor: '22.222.222-2',
    NombreRazonSocialMeroTenedor: 'TENEDOR',
    RutSolicitante: null,
    TelefonoSolicitante: '22223333',
    TipoDocumentoID: null,
    NaturalezaDocumentoID: 3,
    FechaDocumento: '01/02/2024',
    LugarDocumentoID: null,
    AutorizanteDocumentoID: null,
    Tribunal: 'JUZGADO',
    AnoCausa: 2023,
    FechaIngresoRNVM: '02/02/2024',
    Folio: 44,
    EstadoRNVMID: 3,
    FechaRecepcionBanco: '31/01/2024',
    Comentario: 'Nota',
    URLPdf: 'BCDF12.pdf',
    FechaAnotacion: '05/02/2024',
    NroOperacion: 'C100',
    Origen: 'BANCO',
    EnviadoRegistro: false,
    CorrelativoEntrega: 12,
    FechaDigitado: '06/02/2024',
    EnviarRegistro: true,
    ReenviarLimbo: true,
    ObservacionesLimbo: '1',
    EstadoPrimera: 'INSCRITO',
    ValorNotaria: 4330,
    ValorTramita: 0.4,
    ValorAnotacion: 4330,
    NroSolicitudRNVM: 777,
    FechaSolicitudRNVM: '03/02/2024',
    chkRut: true,
    chkEC: false,
    NroBienes: null,
    AnoFiltro: 2024,
    ...extra,
  };
}

const filaContrato = (extra: Record<string, unknown>) => ({
  nroOperacion: 'C100',
  PPU: null,
  EstadoPI: null,
  Existe: 0,
  EstadoMT: null,
  MaestroID: -1,
  RutMeroTenedor: '22.222.222-2',
  NombrerazonSocialMerotenedor: 'TENEDOR',
  FechaRecepcionBanco: '31/01/2024',
  Origen: 'BANCO',
  PPUDV: null,
  NroBienes: null,
  ...extra,
});

function setup({ conPrimera = true, archivos = fakeArchivos() } = {}) {
  const guardadas = new Map<number, string>();
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spTraeDatosMeraTenencia_v2: ({ PPU, NroOperacion, MaestroID }) => {
      if (MaestroID !== null) {
        const id = Number(MaestroID);
        const ppu = guardadas.get(id);
        if (ppu !== undefined) return [filaDatos({ PPU: ppu, MaestroID: id })];
        // 70 and 75 share the plate.
        if (id === 70) return [filaDatos()];
        if (id === 75) return [filaDatos({ MaestroID: 75, NroOperacion: 'C300' })];
        return [];
      }
      if (PPU === 'BCDF12') return [filaDatos(), filaDatos({ MaestroID: 75 })];
      if (PPU === 'PRIM99') return [filaDatos({ PPU, DesdePrimera: true, MaestroID: -1 })];
      if (PPU === null && NroOperacion === 'C100') return [filaDatos()];
      return [];
    },
    spTraeListaPPUContrato: ({ NroOperacion }) =>
      NroOperacion === 'C100'
        ? [
            filaContrato({ PPU: 'AAAA11', PPUDV: '1', EstadoPI: 'INSCRITO' }),
            filaContrato({ PPU: 'BCDF12', Existe: 1, MaestroID: 70, EstadoMT: 'EN PROCESO' }),
          ]
        : [],
    spGetDatosPrimeraInscripcion: () =>
      conPrimera
        ? [{ RutCliente: '33.333.333-3', RazonSocialCliente: 'LEASING', Estado: 'INSCRITO' }]
        : [],
    spTraeUltimaDireccionCliente_v2: () => [{ RAZONSOCIAL: ' PERSONA ' }],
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
    spInsertMeraTenencia: ({ MaestroID, PPU }) => {
      const id = Number(MaestroID) < 0 ? 71 : Number(MaestroID);
      guardadas.set(id, String(PPU));
      return { output: { Status: id } };
    },
    spInsertReingresoMeraTenencia: () => ({ output: { Status: 91 } }),
    spDeleteTransferencia: ({ MaestroID }) => ({ output: { Status: MaestroID } }),
    spListaEstados: () => [{ EstadoID: 6, Estado: 'INGRESADO' }],
    spObervacionesLimbo: () => [{ ObservacionLimboID: 1, Observacion: 'SIN TIMBRE' }],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Mera Tenencia' }],
    spListadoMonto: ({ TipoValor }) =>
      TipoValor === 'T' ? [{ Monto: '0,4' }] : [{ Monto: '4330' }],
    spListaTituloMeraTenencia: () => [{ TituloMeraTenenciaID: 1, TituloMeraTenencia: 'LEASING' }],
    spCalidadMeroTenedor: () => [{ CalidadMeroTenedorID: 1, CalidadMeroTenedor: 'ARRENDATARIO' }],
    spListaTipoDocumentos: () => [{ TipoDocumentoID: 2, TipoDocumento: 'PRIVADO' }],
    spNaturalezaDocumento: () => [{ NaturalezaDocID: 2, NaturalezaDoc: 'CONTRATO' }],
    spListaNotarios: () => [{ NotarioID: 43, Notario: 'NOTARIO' }],
    spCMBCiudades: () => [{ Texto: 'SANTIAGO', Valor: 34 }],
  });
  const app = createApp({
    env: {
      ...testEnv,
      MERA_TENENCIA_RUT_SOLICITANTE: '44.444.444-4',
      MERA_TENENCIA_TELEFONO_SOLICITANTE: '5550000',
    },
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    archivosClient: archivos.client,
  });
  return { app, fake, archivos };
}

type Ctx = ReturnType<typeof setup>;
const CSRF = { 'X-Requested-With': 'tramita' };
const URL = '/api/mera-tenencia';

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

const plantilla = {
  anoFiltro: 2024,
  nroOperacion: 'C200',
  tituloMeraTenenciaId: 1,
  lugarDocumentoId: 34,
  valorTramita: '0,4',
  valorNotaria: '4330',
  valorAnotacion: '',
  estadoId: 6,
  observacionesLimbo: [1],
};

const datos = { ...plantilla, ppu: 'ghjk34' };

describe('mera tenencia API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('finds the Mera Tenencia by plate with the corrections of the ASP', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/bcdf12`)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      desdePrimera: false,
      productos: ['Mera Tenencia'],
      meraTenencia: {
        id: 70,
        tituloMeraTenenciaId: 1,
        calidadMeroTenedorId: 2,
        tipoDocumentoId: 2,
        lugarDocumentoId: 34,
        notarioId: 43,
        valorTramita: '0,4',
        nroBienes: '0',
        estadoPrimera: 'INSCRITO',
        pdfContrato: 'MC100.pdf',
      },
    });
  });

  it('without a Mera Tenencia, gives the data of the Primera Inscripción as a new one', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/PRIM99`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      desdePrimera: true,
      meraTenencia: { id: null, ppu: 'PRIM99' },
    });
  });

  it('proposes the values of the ASP for a new one of the client', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/nueva`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      id: null,
      rutPropietario: '3-5',
      tituloMeraTenenciaId: 1,
      tipoDocumentoId: 2,
      lugarDocumentoId: 34,
      notarioId: 43,
      valorTramita: '0,4',
      valorAnotacion: '4300',
    });
  });

  it('needs the permission', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/BCDF12`)
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });

  it('returns the lists and amounts', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/catalogos`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toMatchObject({
      notarios: [{ id: 43 }],
      ciudades: [{ id: 34, nombre: 'SANTIAGO' }],
      montos: { tramita: ['0,4'], notaria: ['4330'], anotacion: ['4330'] },
    });
  });

  it('creates one with amounts as numbers and the client as propietario', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertMeraTenencia')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      MaestroID: -1,
      TipoSolicitudID: 'M',
      PPU: 'GHJK34',
      NroOperacion: 'C200',
      RutPropietarioActual: '3-5',
      DireccionPropietarioActual: 'CALLE',
      ValorTramita: 0.4,
      ValorNotaria: 4330,
      ValorAnotacion: null,
      LugarDocumentoID: '34',
      AutorizanteDocumentoID: -1,
      FechaIngresoRNVM: null,
      URLPdf: 'GHJK34.pdf',
      ReenviarLimbo: null,
    });
  });

  it('rejects a plate the contract already has', async () => {
    const res = await request(ctx.app)
      .post(URL)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'BCDF12', nroOperacion: 'C100' });
    expect(res.status).toBe(409);
    expect(llamadas(ctx, 'spInsertMeraTenencia')).toHaveLength(0);
  });

  it('opens, modifies and deletes each record of a repeated plate by its ID', async () => {
    const cookie = await sesion(ctx);
    const ver = await request(ctx.app).get(`${URL}/registro/75`).set('Cookie', cookie);
    expect(ver.body).toMatchObject({ id: 75, ppu: 'BCDF12', nroOperacion: 'C300' });
    expect(llamadas(ctx, 'spTraeDatosMeraTenencia_v2')[0]?.inputs).toEqual({
      ClienteID: 2,
      PPU: null,
      NroOperacion: null,
      MaestroID: 75,
    });

    const put = await request(ctx.app)
      .put(`${URL}/registro/75`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'BCDF12' });
    expect(put.body).toMatchObject({ id: 75 });
    expect(llamadas(ctx, 'spInsertMeraTenencia')[0]?.inputs).toMatchObject({ MaestroID: 75 });

    await request(ctx.app).delete(`${URL}/registro/75`).set(CSRF).set('Cookie', cookie);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toMatchObject({ MaestroID: 75 });
  });

  it('answers 404 for a record that is not a Mera Tenencia of the client, without writing', async () => {
    const cookie = await sesion(ctx);
    const ruta = `${URL}/registro/999`;
    const respuestas = [
      await request(ctx.app).get(ruta).set('Cookie', cookie),
      await request(ctx.app).put(ruta).set(CSRF).set('Cookie', cookie).send(datos),
      await request(ctx.app).delete(ruta).set(CSRF).set('Cookie', cookie),
      await request(ctx.app).post(`${ruta}/copiar-reingreso`).set(CSRF).set('Cookie', cookie),
    ];
    expect(respuestas.map((r) => r.status)).toEqual([404, 404, 404, 404]);
    expect(llamadas(ctx, 'spInsertMeraTenencia')).toHaveLength(0);
    expect(llamadas(ctx, 'spDeleteTransferencia')).toHaveLength(0);
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')).toHaveLength(0);
  });

  it('modifies keeping the read-only dates and Reenviar Limbo, and deletes', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put(`${URL}/registro/70`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ...datos, ppu: 'BCDF12' });
    const del = await request(ctx.app).delete(`${URL}/registro/70`).set(CSRF).set('Cookie', cookie);

    expect(put.status).toBe(200);
    expect(llamadas(ctx, 'spInsertMeraTenencia')[0]?.inputs).toMatchObject({
      MaestroID: 70,
      FechaIngresoRNVM: '02/02/2024',
      FechaAnotacion: '05/02/2024',
      ReenviarLimbo: true,
    });
    expect(del.status).toBe(204);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 70,
    });
  });

  it('searches a contract: its plates and a template with the client of the Primera', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/contrato/C100`)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body.ppus).toEqual([
      expect.objectContaining({ ppu: 'AAAA11', existe: false, estadoPrimera: 'INSCRITO' }),
      expect.objectContaining({ ppu: 'BCDF12', existe: true, estadoMeraTenencia: 'EN PROCESO' }),
    ]);
    expect(res.body.plantilla).toMatchObject({
      id: null,
      ppu: '',
      nroOperacion: 'C100',
      rutMeroTenedor: '33.333.333-3',
      razonSocialMeroTenedor: 'LEASING',
      estadoId: 6,
      telefonoSolicitante: '5550000',
      rutSolicitante: '',
      folio: '',
      valorAnotacion: '4300',
    });
  });

  it('without a Primera, the template takes the contract and the solicitante of the environment', async () => {
    ctx = setup({ conPrimera: false });
    const res = await request(ctx.app)
      .get(`${URL}/contrato/C100`)
      .set('Cookie', await sesion(ctx));
    expect(res.body.plantilla).toMatchObject({
      rutMeroTenedor: '22.222.222-2',
      rutSolicitante: '44.444.444-4',
      origen: 'BANCO',
    });
  });

  it('answers 404 for a contract without plates', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/contrato/NADA`)
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(404);
  });

  it('creates the Mera Tenencias of a contract as the ASP (marked -9, typed -1)', async () => {
    const res = await request(ctx.app)
      .post(`${URL}/contrato/C100`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({
        datos: { ...plantilla, nroOperacion: 'C100' },
        asignar: ['AAAA11'],
        nuevas: [{ ppu: 'zzzz99', dv: '' }],
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ creadas: 2 });
    const inputs = llamadas(ctx, 'spInsertMeraTenencia').map((c) => c.inputs);
    expect(inputs).toEqual([
      expect.objectContaining({ MaestroID: -9, PPU: 'AAAA11', PPUDV: '1', URLPdf: 'AAAA11.pdf' }),
      expect.objectContaining({ MaestroID: -1, PPU: 'ZZZZ99', PPUDV: null, NroOperacion: 'C100' }),
    ]);
  });

  it('with nothing marked, the typed plates fill the empty rows of the contract (-9)', async () => {
    await request(ctx.app)
      .post(`${URL}/contrato/C100`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ datos: { ...plantilla, nroOperacion: 'C100' }, nuevas: [{ ppu: 'ZZZZ99', dv: '' }] });
    expect(llamadas(ctx, 'spInsertMeraTenencia')[0]?.inputs).toMatchObject({ MaestroID: -9 });
  });

  it('rejects plates that cannot be assigned in the contract', async () => {
    const res = await request(ctx.app)
      .post(`${URL}/contrato/C100`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ datos: plantilla, asignar: ['BCDF12'] });
    expect(res.status).toBe(400);
    expect(llamadas(ctx, 'spInsertMeraTenencia')).toHaveLength(0);
  });

  it('copies the saved Mera Tenencia to a Reingreso MT', async () => {
    const res = await request(ctx.app)
      .post(`${URL}/registro/70/copiar-reingreso`)
      .set(CSRF)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ppu: 'BCDF12' });
    expect(llamadas(ctx, 'spInsertReingresoMeraTenencia')[0]?.inputs).toMatchObject({
      MaestroID: -1,
      TipoSolicitudID: 'D',
      PPU: 'BCDF12',
      NombreRazonSocialMeroTenedor: 'TENEDOR',
      Tribunal: 'JUZGADO',
      TituloMeraTenenciaID: 1,
      ReenviarLimbo: null,
    });
  });

  it('gives the name of the mero tenedor by RUT', async () => {
    const res = await request(ctx.app)
      .get(`${URL}/nombre-rut/22.222.222-2`)
      .set('Cookie', await sesion(ctx));
    expect(res.body).toEqual({ nombre: 'PERSONA' });
  });

  it('links the PDF of the plate and the one of the contract, "M<Nro.Operación>.pdf"', async () => {
    const ctx = setup({ archivos: fakeArchivos(['zeta/mbcdf12.pdf', 'zeta/mc100.pdf']) });
    const res = await request(ctx.app)
      .get('/api/mera-tenencia/registro/70/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.pdf).toMatchObject({ nombre: 'MBCDF12.pdf' });
    expect(res.body.pdfContrato).toMatchObject({ nombre: 'MC100.pdf' });
  });

  it('links the PDF "P<ppu>.pdf" of each plate of a contract that has it', async () => {
    const ctx = setup({ archivos: fakeArchivos(['zeta/paaaa11.pdf']) });
    const res = await request(ctx.app)
      .get('/api/mera-tenencia/contrato/C100/archivos')
      .set('Cookie', await sesion(ctx));
    expect(res.status).toBe(200);
    expect(res.body.ppus.AAAA11).toMatchObject({ nombre: 'PAAAA11.pdf' });
    expect(res.body.ppus.BCDF12).toBeNull();
    expect(ctx.archivos.calls).toHaveLength(1);
  });
});
