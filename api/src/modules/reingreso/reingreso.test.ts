import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { FileApiError } from '../archivos/archivos.client.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

function filaDatos(extra: Record<string, unknown> = {}) {
  return {
    MaestroID: 70,
    ClienteID: 2,
    PPU: 'BCDF12',
    TipoSolicitudID: 'R',
    TipoSolicitud: 'Reingreso',
    NroOperacion: 'OP1',
    NroSolicitudRNVM: 123456,
    Oficina: 'SANTIAGO',
    Material: 'XYZ',
    FechaIngresoRNVM: '05/03/2024',
    EstadoRNVMID: 3,
    Estado: 'EN PROCESO',
    OficinaRechazo: 'OFICINA ANTIGUA',
    CausaRechazo: 'Falta firma',
    SolicitudBanco: true,
    FechaSolicitudBanco: '06/03/2024',
    DocumentoSolicitados: 'Factura',
    TieneListadoR: false,
    IndicarAlerta: true,
    CorrelativoEntrega: 12,
    UrlPDF: 'BCDF12.pdf',
    ReenviarLimbo: true,
    ObservacionesLimbo: '1, 3',
    Folio: null,
    FechaRecepcionBanco: new Date(Date.UTC(2024, 2, 4)),
    PPUDV: '9',
    chkRut: true,
    chkEC: false,
    AnoFiltro: 2024,
    ...extra,
  };
}

function setup(existentes: string[] = ['BCDF12'], archivos = fakeArchivos([])) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [
      { ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true },
      { ClienteID: 8, Cliente: 'Ocho', URLBotonEntrada: null, Activo: true },
    ],
    spTraeDatosReingreso: ({ PPU, ClienteID }) =>
      existentes.includes(String(PPU)) && ClienteID === 2 ? [filaDatos({ PPU })] : [],
    spTraeDatosRechazo: () => [
      { NroSolicitud: 555, Fecha: new Date(Date.UTC(2024, 0, 15)), Observaciones: 'MAIPU' },
    ],
    spInsertReingreso: ({ MaestroID, PPU }) => {
      existentes.push(String(PPU));
      return { output: { Status: MaestroID === -1 ? 71 : MaestroID } };
    },
    spDeleteRechazos: () => ({ output: { Status: 0 } }),
    spInsertRechazos: () => ({ output: { Status: null } }),
    spDeleteTransferencia: ({ MaestroID }) => ({ output: { Status: MaestroID } }),
    spListaEstados: () => [{ EstadoID: 3, Estado: 'EN PROCESO' }],
    spObervacionesLimbo: () => [{ ObservacionLimboID: 1, Observacion: 'SIN TIMBRE' }],
    sp_ListaProductosPPU_v2: () => [{ Producto: 'Reingreso' }, { Producto: 'Transferencia' }],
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

async function sesion(ctx: Ctx, usuario = '11.111.111-1', clienteId: number | null = 2) {
  const login = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  if (clienteId === null) return cookieOf(login);
  const res = await request(ctx.app)
    .put('/api/auth/cliente')
    .set(CSRF)
    .set('Cookie', cookieOf(login))
    .send({ clienteId });
  return cookieOf(res);
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

const datos = {
  ppu: 'bcdf12',
  ppuDv: '9',
  nroOperacion: 'OP1',
  nroSolicitudRnvm: '123456',
  fechaSolicitudRnvm: '05/03/2024',
  material: '',
  estadoId: 3,
  observacionesLimbo: [1, 3],
  anoFiltro: 2024,
  rechazos: [{ nroSolicitud: '555', fecha: '15/01/2024', oficina: 'MAIPU' }],
};

describe('reingreso API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('finds the Reingreso of the active client by plate, with the products of the plate', async () => {
    const res = await request(ctx.app)
      .get('/api/reingreso/bcdf12')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      productos: ['Reingreso', 'Transferencia'],
      reingreso: {
        id: 70,
        ppu: 'BCDF12',
        nroSolicitudRnvm: '123456',
        fechaRecepcionBanco: '04/03/2024',
        estadoId: 3,
        avisoCav: true,
        correlativoEntrega: '12',
        folio: '',
        observacionesLimbo: [1, 3],
        pdf: 'BCDF12.pdf',
        rechazos: [{ nroSolicitud: '555', fecha: '15/01/2024', oficina: 'MAIPU' }],
      },
    });
    expect(llamadas(ctx, 'spTraeDatosReingreso')[0]?.inputs).toEqual({
      MaestroID: -1,
      ClienteID: 2,
      PPU: 'BCDF12',
    });
  });

  it('answers reingreso null when the client has none with that plate', async () => {
    const res = await request(ctx.app)
      .get('/api/reingreso/ZZZZ99')
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    expect(res.body.reingreso).toBeNull();
  });

  it('needs the permission and an active client', async () => {
    const perfil4 = await request(ctx.app)
      .get('/api/reingreso/BCDF12')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(perfil4.status).toBe(403);

    const sinCliente = await request(ctx.app)
      .get('/api/reingreso/BCDF12')
      .set('Cookie', await sesion(ctx, '11.111.111-1', null));
    expect(sinCliente.status).toBe(409);
  });

  it('returns the lists of the form', async () => {
    const res = await request(ctx.app)
      .get('/api/reingreso/catalogos')
      .set('Cookie', await sesion(ctx));

    expect(res.body).toEqual({
      estados: [{ id: 3, nombre: 'EN PROCESO' }],
      observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
    });
  });

  it('creates a Reingreso with its rechazos', async () => {
    const res = await request(ctx.app)
      .post('/api/reingreso')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, ppu: 'ghjk34' });

    expect(res.status).toBe(201);
    expect(llamadas(ctx, 'spInsertReingreso')[0]?.inputs).toMatchObject({
      ClienteID: 2,
      MaestroID: -1,
      PPU: 'GHJK34',
      TipoSolicitudID: 'R',
      NroSolicitudRNVM: 123456,
      FechaSolicitudRNVM: '05/03/2024',
      FechaSolicitud: null,
      EstadoRNVMID: 3,
      PDF: 'GHJK34.pdf',
      ObservacionesLimbo: '1, 3',
      OficinaRechazo: '',
      ReenviarLimbo: null,
      Material: '',
      cboAnoFiltro: 2024,
    });
    expect(llamadas(ctx, 'spDeleteRechazos')[0]?.inputs).toEqual({ MaestroID: 71 });
    expect(llamadas(ctx, 'spInsertRechazos')[0]?.inputs).toEqual({
      MaestroID: 71,
      NroSolicitud: 555,
      Fecha: '15/01/2024',
      Observaciones: 'MAIPU',
    });
  });

  it('rejects a new Reingreso when the client already has that plate', async () => {
    const res = await request(ctx.app)
      .post('/api/reingreso')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send(datos);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('La patente BCDF12 ya tiene un Reingreso');
    expect(llamadas(ctx, 'spInsertReingreso')).toHaveLength(0);
  });

  it('fills Material with BGL for client 8, as the ASP', async () => {
    await request(ctx.app)
      .post('/api/reingreso')
      .set(CSRF)
      .set('Cookie', await sesion(ctx, '11.111.111-1', 8))
      .send({ ...datos, ppu: 'GHJK34' });

    expect(llamadas(ctx, 'spInsertReingreso')[0]?.inputs).toMatchObject({ Material: 'BGL' });
  });

  it('modifies the Reingreso found by plate and keeps the fields the screen does not show', async () => {
    const res = await request(ctx.app)
      .put('/api/reingreso/BCDF12')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ ...datos, estadoId: null, rechazos: [] });

    expect(res.status).toBe(200);
    expect(llamadas(ctx, 'spInsertReingreso')[0]?.inputs).toMatchObject({
      MaestroID: 70,
      EstadoRNVMID: -1,
      OficinaRechazo: 'OFICINA ANTIGUA',
      ReenviarLimbo: true,
    });
    expect(llamadas(ctx, 'spInsertRechazos')).toHaveLength(0);
  });

  it('answers 404 when modifying or deleting a plate the client does not have', async () => {
    const cookie = await sesion(ctx);
    const put = await request(ctx.app)
      .put('/api/reingreso/ZZZZ99')
      .set(CSRF)
      .set('Cookie', cookie)
      .send(datos);
    const del = await request(ctx.app)
      .delete('/api/reingreso/ZZZZ99')
      .set(CSRF)
      .set('Cookie', cookie);

    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
    expect(llamadas(ctx, 'spInsertReingreso')).toHaveLength(0);
    expect(llamadas(ctx, 'spDeleteTransferencia')).toHaveLength(0);
  });

  it('deletes the Reingreso of the client', async () => {
    const res = await request(ctx.app)
      .delete('/api/reingreso/BCDF12')
      .set(CSRF)
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(204);
    expect(llamadas(ctx, 'spDeleteTransferencia')[0]?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 70,
    });
  });

  it('validates the data', async () => {
    const res = await request(ctx.app)
      .post('/api/reingreso')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({
        ...datos,
        ppu: 'GHJK34',
        fechaSolicitudRnvm: '31/02/2024',
        nroSolicitudRnvm: '12a',
        rechazos: [{ nroSolicitud: '', fecha: '', oficina: '' }],
        extra: 1,
      });

    expect(res.status).toBe(400);
    const paths = (res.body.error.details as { path: string }[]).map((d) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'body.fechaSolicitudRnvm',
        'body.nroSolicitudRnvm',
        'body.rechazos.0.nroSolicitud',
      ]),
    );
  });

  describe('PDF', () => {
    const conPdf = (...archivos: string[]) => setup(['BCDF12'], fakeArchivos(archivos));

    it('links "R<ppu>.pdf" of the client folder, or else "<ppu>.pdf", as the ASP', async () => {
      const ctx = conPdf('zeta/bcdf12.pdf', 'zeta/rbcdf12.pdf');
      const res = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', await sesion(ctx));
      expect(res.status).toBe(200);
      expect(res.body.pdf).toMatchObject({ nombre: 'RBCDF12.pdf' });
      expect(ctx.archivos.calls).toEqual([
        [
          { carpeta: 'Zeta', nombre: 'RBCDF12.pdf' },
          { carpeta: 'Zeta', nombre: 'BCDF12.pdf' },
        ],
      ]);

      const solo = conPdf('zeta/bcdf12.pdf');
      const otra = await request(solo.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', await sesion(solo));
      expect(otra.body.pdf).toMatchObject({ nombre: 'BCDF12.pdf' });
    });

    it('answers pdf null without the file, and 404 for a plate of another client', async () => {
      const ctx = conPdf();
      const cookie = await sesion(ctx);
      const sin = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', cookie);
      expect(sin.body).toEqual({ pdf: null });
      const ajena = await request(ctx.app)
        .get('/api/reingreso/ZZZZ99/archivos')
        .set('Cookie', cookie);
      expect(ajena.status).toBe(404);
      expect(ctx.archivos.calls).toHaveLength(1);
    });

    it('still answers when the file service fails, without links', async () => {
      const ctx = setup(['BCDF12'], {
        client: {
          existen: () => Promise.reject(new Error('down')),
          enlace: () => Promise.reject(new Error('down')),
          enlaceZip: () => Promise.reject(new Error('down')),
        },
        calls: [],
        enlaces: [],
        lotes: [],
      });
      const res = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', await sesion(ctx));
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ pdf: null });
    });

    it('opens the file with a short-lived token that api-file issues for its folder and name', async () => {
      const ctx = conPdf('zeta/rbcdf12.pdf');
      const cookie = await sesion(ctx);
      const { body } = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', cookie);
      const abrir = await request(ctx.app)
        .post('/api/archivos/abrir')
        .set(CSRF)
        .set('Cookie', cookie)
        .send({ ref: (body as { pdf: { ref: string } }).pdf.ref });
      expect(abrir.status).toBe(200);
      expect(abrir.headers['cache-control']).toBe('no-store');
      // The browser posts the token to this URL: no folder, name or expiry in it.
      expect(abrir.body).toEqual({
        url: 'http://files.test/api/archivo/v2/pdf',
        token: 'token:zeta/rbcdf12.pdf:60',
      });
      expect(ctx.archivos.enlaces).toEqual([
        { archivo: { carpeta: 'Zeta', nombre: 'RBCDF12.pdf' }, segundos: 60 },
      ]);
    });

    it('answers 404 when the file is gone and 502 when api-file fails', async () => {
      const archivos = fakeArchivos(['zeta/rbcdf12.pdf']);
      const ctx = setup(['BCDF12'], archivos);
      const cookie = await sesion(ctx);
      const { body } = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', cookie);
      const ref = (body as { pdf: { ref: string } }).pdf.ref;
      const abrir = () =>
        request(ctx.app).post('/api/archivos/abrir').set(CSRF).set('Cookie', cookie).send({ ref });

      archivos.client.enlace = () => Promise.resolve(null);
      expect((await abrir()).status).toBe(404);
      archivos.client.enlace = () => Promise.reject(new FileApiError());
      expect((await abrir()).status).toBe(502);
    });

    it('does not open a reference of another user, of another client or altered', async () => {
      const ctx = conPdf('zeta/rbcdf12.pdf');
      const cookie = await sesion(ctx);
      const { body } = await request(ctx.app)
        .get('/api/reingreso/BCDF12/archivos')
        .set('Cookie', cookie);
      const { ref } = (body as { pdf: { ref: string } }).pdf;
      const abrir = (r: string, c: string) =>
        request(ctx.app).post('/api/archivos/abrir').set(CSRF).set('Cookie', c).send({ ref: r });

      // The same user after changing to another client, another user, an altered reference.
      expect((await abrir(ref, await sesion(ctx, '11.111.111-1', 8))).status).toBe(404);
      expect((await abrir(ref, await sesion(ctx, '44.444.444-4'))).status).toBe(403);
      expect((await abrir(`${ref}x`, cookie)).status).toBe(404);
      expect(
        (await request(ctx.app).post('/api/archivos/abrir').set(CSRF).send({ ref })).status,
      ).toBe(401);
      // The reference only travels in the body.
      expect(
        (await request(ctx.app).get('/api/archivos/abrir').query({ ref }).set('Cookie', cookie))
          .status,
      ).toBe(404);
      expect(ctx.archivos.enlaces).toHaveLength(0);
    });
  });
});
