import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { NotFoundError } from '../../shared/errors.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import { CAMPOS_PRODUCTO } from '../productos/productos.repository.js';
import { createPlantillasStore, type PlantillasStore } from './certificados.plantillas.js';
import type { Plantillas } from './certificados.schemas.js';
import { llenarParrafo } from './certificados.service.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const plantillas: Plantillas = {
  parrafosTag: [
    'PRIMERO: {tipoVehiculo} {marca} {ppu} de {razonSocialCliente} en {domicilioCliente} {otro}',
  ],
  clientes: {
    '2': {
      encabezado: { imagen: 'logo.jpg', ancho: 245 },
      firmas: {
        leasing: [{ imagen: 'firma1.jpg', lineas: [{ texto: 'NOMBRE', negrita: true }] }],
        tag: [{ imagen: 'firma2.jpg' }],
      },
    },
    '3': { firmas: { leasing: [{ imagen: 'otra.jpg' }] } },
  },
};

const fila = {
  MaestroID: 77,
  PPU: 'bcdf12',
  NroOperacion: '612476',
  NroFactura: 43651,
  AnoFabricacion: 2025,
  Color: 'negro',
  TipoVehiculo: 'camioneta',
  Marca: 'marca x',
  Modelo: 'modelo y',
  VencimientoContrato: '01/04/2028',
  RutCliente: '76.000.000-0',
  RazonSocialCliente: 'EMPRESA SPA',
  DomicilioCliente: 'Calle Uno',
  NumDomicilioCliente: '100',
  ComplementoCliente: null,
  ComunaCliente: 'Paine',
};

function fakePlantillas(datos: Plantillas | null = plantillas): PlantillasStore & {
  leidas: string[];
} {
  const leidas: string[] = [];
  const vacio = createPlantillasStore(undefined);
  return {
    leidas,
    leer: () => (datos ? Promise.resolve(datos) : vacio.leer()),
    imagen: (nombre) => {
      leidas.push(nombre);
      if (!datos) return vacio.imagen(nombre);
      return nombre === 'firma1.jpg'
        ? Promise.resolve(Buffer.from('jpg'))
        : Promise.reject(new NotFoundError('Imagen no encontrada'));
    },
  };
}

function setup(store = fakePlantillas()) {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true }],
    spDatosCertificado_v2: ({ MaestroID }) =>
      MaestroID === 77
        ? [fila]
        : MaestroID === 79
          ? [{ ...fila, MaestroID: 79, VencimientoContrato: null }]
          : [],
    spGetDatosCliente: () => [{ RutCliente: '97.036.000-K', Cliente: 'Banco Zeta' }],
    spGetCorrelativo: () => ({ output: { Status: 9 } }),
    // Productos list: record 77, one that is no longer found (78) and 79.
    spListadoProducto_v2: () =>
      [77, 78, 79].map((MaestroID) => ({
        ...Object.fromEntries(CAMPOS_PRODUCTO.map((c) => [c, null])),
        MaestroID,
        Total: 3,
      })),
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    plantillasCertificados: store,
  });
  return { app, fake, store };
}

type Ctx = ReturnType<typeof setup>;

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

const correlativos = (ctx: Ctx) => ctx.fake.calls.filter((c) => c.proc === 'spGetCorrelativo');

describe('Certificados API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('gives the Leasing certificate with the data, the bank and its signatures, and adds 1 to the correlativo', async () => {
    const res = await request(ctx.app)
      .post('/api/certificados/primeraInscripcion/leasing')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 77 });

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({
      tipo: 'leasing',
      emisor: { nombre: 'Banco Zeta', rut: '97.036.000-K' },
      encabezado: { imagen: 'logo.jpg', ancho: 245 },
      nroFactura: '43651',
      nroOperacion: '612476',
      razonSocialCliente: 'EMPRESA SPA',
      vencimiento: '01 de abril de 2028',
      vehiculo: { tipo: 'CAMIONETA', marca: 'MARCA X', modelo: 'MODELO Y', color: 'NEGRO' },
      parrafos: [],
      firmas: [{ imagen: 'firma1.jpg', lineas: [{ texto: 'NOMBRE', negrita: true }] }],
    });
    expect((res.body as { vehiculo: { ppu: string } }).vehiculo.ppu).toMatch(/^BCDF12-\w$/);
    expect((res.body as { fecha: string }).fecha).toMatch(/^\d{2} de [a-z]+ de \d{4}$/);
    expect(correlativos(ctx)).toHaveLength(1);
    expect(correlativos(ctx)[0]?.inputs).toMatchObject({ Clienteid: 2, TipoSolicitudID: 'P' });
    expect(ctx.fake.calls.find((c) => c.proc === 'spDatosCertificado_v2')?.inputs).toEqual({
      ClienteID: 2,
      MaestroID: 77,
    });
  });

  it('fills the TAG paragraphs with the record and leaves unknown placeholders', async () => {
    const res = await request(ctx.app)
      .post('/api/certificados/primeraInscripcion/tag')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 77 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      parrafos: ['PRIMERO: CAMIONETA MARCA X bcdf12 de EMPRESA SPA en CALLE UNO 100 {otro}'],
      firmas: [{ imagen: 'firma2.jpg' }],
    });
  });

  it('fills only the known placeholders', () => {
    expect(
      llenarParrafo('{ano}/{comunaCliente}', {
        tipoVehiculo: '',
        marca: '',
        modelo: '',
        ano: '2025',
        ppu: '',
        razonSocialCliente: '',
        rutCliente: '',
        domicilioCliente: '',
        comunaCliente: 'Paine',
      }),
    ).toBe('2025/Paine');
  });

  it('says "SIN FECHA" without contract expiry, as the ASP', async () => {
    const res = await request(ctx.app)
      .post('/api/certificados/transferencia/leasing')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 79 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ vencimiento: '**** SIN FECHA *****' });
  });

  it('Transferencia has no TAG certificate', async () => {
    const res = await request(ctx.app)
      .post('/api/certificados/transferencia/tag')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 77 });
    expect(res.status).toBe(404);
    expect(correlativos(ctx)).toHaveLength(0);
  });

  it('404 for a record not found for the active client, without adding to the correlativo', async () => {
    const res = await request(ctx.app)
      .post('/api/certificados/transferencia/copec')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 78 });
    expect(res.status).toBe(404);
    expect(correlativos(ctx)).toHaveLength(0);
  });

  it('403 without the permission of the form (profile 4) and 400 with a bad id', async () => {
    const cookie4 = await sesion(ctx, '44.444.444-4');
    const prohibido = await request(ctx.app)
      .post('/api/certificados/primeraInscripcion/leasing')
      .set(CSRF)
      .set('Cookie', cookie4)
      .send({ maestroId: 77 });
    expect(prohibido.status).toBe(403);

    const malo = await request(ctx.app)
      .post('/api/certificados/primeraInscripcion/leasing')
      .set(CSRF)
      .set('Cookie', await sesion(ctx))
      .send({ maestroId: 'x' });
    expect(malo.status).toBe(400);
  });

  it('serves only images of the active client templates', async () => {
    const cookie = await sesion(ctx);
    const propia = await request(ctx.app)
      .get('/api/certificados/imagenes/firma1.jpg')
      .set('Cookie', cookie);
    expect(propia.status).toBe(200);
    expect(propia.headers['content-type']).toBe('image/jpeg');
    expect(propia.headers['cache-control']).toBe('private, max-age=300');

    const ajena = await request(ctx.app)
      .get('/api/certificados/imagenes/otra.jpg')
      .set('Cookie', cookie);
    expect(ajena.status).toBe(404);
    expect(ctx.store.leidas).toEqual(['firma1.jpg']);

    const ruta = await request(ctx.app)
      .get('/api/certificados/imagenes/..%2Fplantillas.json')
      .set('Cookie', cookie);
    expect(ruta.status).toBe(400);

    const sinSesion = await request(ctx.app).get('/api/certificados/imagenes/firma1.jpg');
    expect(sinSesion.status).toBe(401);
  });

  it('503 when the private folder is not configured', async () => {
    const sinCarpeta = setup(fakePlantillas(null));
    const res = await request(sinCarpeta.app)
      .post('/api/certificados/primeraInscripcion/leasing')
      .set(CSRF)
      .set('Cookie', await sesion(sinCarpeta))
      .send({ maestroId: 77 });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ error: { code: 'CERTIFICADOS_NO_CONFIGURADOS' } });
  });

  it('gives Leasing and Copec of the first 120 records of the Productos filter, without correlativo', async () => {
    const res = await request(ctx.app)
      .get('/api/certificados/masivos')
      .query({ producto: 'P', ppu: 'BCDF12' })
      .set('Cookie', await sesion(ctx));

    expect(res.status).toBe(200);
    const { certificados } = res.body as { certificados: { tipo: string; vencimiento: string }[] };
    expect(certificados.map((c) => c.tipo)).toEqual(['leasing', 'copec', 'leasing', 'copec']);
    expect(certificados[2]?.vencimiento).toBe('**** SIN FECHA *****');
    expect(correlativos(ctx)).toHaveLength(0);
    const lista = ctx.fake.calls.find((c) => c.proc === 'spListadoProducto_v2');
    expect(lista?.inputs).toMatchObject({ ClienteID: 2, PPU: 'BCDF12' });
  });

  it('asks the Productos permission for the bulk certificates', async () => {
    const res = await request(ctx.app)
      .get('/api/certificados/masivos')
      .set('Cookie', await sesion(ctx, '44.444.444-4'));
    expect(res.status).toBe(403);
  });
});
