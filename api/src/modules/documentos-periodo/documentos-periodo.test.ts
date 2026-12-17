import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { fakeArchivos } from '../../test/fake-archivos.js';
import { createFakeDb } from '../../test/fake-db.js';

const CSRF = { 'X-Requested-With': 'tramita' };

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '22.222.222-2': { UserID: 22, Perfil: 1 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

interface Fila {
  id: number;
  TipoSolicitudID: string;
  Mes: number;
  Ano: number | null;
  Correlativos: string | null;
  NroFactura: string;
  PDF: string | null;
  ClienteID: number;
}

const contiene = (correlativos: string | null, n: unknown) =>
  n === '' || ` ${correlativos ?? ''},`.includes(` ${String(n)},`);

function setup(archivos = fakeArchivos(['documentos banco/c.pdf'])) {
  const tabla: Fila[] = [
    {
      id: 1,
      TipoSolicitudID: 'P',
      Mes: 6,
      Ano: 2013,
      Correlativos: '116, 117',
      NroFactura: '520',
      PDF: 'a',
      ClienteID: 1,
    },
    {
      id: 2,
      TipoSolicitudID: 'T',
      Mes: 3,
      Ano: 2024,
      Correlativos: '10, 11',
      NroFactura: '700',
      PDF: 'b',
      ClienteID: 2,
    },
    {
      id: 3,
      TipoSolicitudID: 'P',
      Mes: 11,
      Ano: 2024,
      Correlativos: '12',
      NroFactura: '701',
      PDF: null,
      ClienteID: 2,
    },
    {
      id: 4,
      TipoSolicitudID: 'P',
      Mes: 1,
      Ano: 2023,
      Correlativos: null,
      NroFactura: '650',
      PDF: 'c',
      ClienteID: 2,
    },
  ];

  const lista = (columna: string) => (i: Record<string, unknown>) =>
    tabla
      .filter(
        (f) =>
          f.ClienteID === i.ClienteID &&
          (i.TipoSolicitudID === '' || f.TipoSolicitudID === i.TipoSolicitudID) &&
          (i.Mes === -1 || f.Mes === i.Mes) &&
          (i.Ano === -1 || f.Ano === i.Ano) &&
          contiene(f.Correlativos, i.Correlativo) &&
          (i.NroFactura === undefined || i.NroFactura === '' || f.NroFactura === i.NroFactura),
      )
      .map(({ id, ClienteID: _c, NroFactura, ...resto }) =>
        columna === 'LiquidacionID'
          ? { LiquidacionID: id, ...resto }
          : { FacturasEmitidasID: id, NroFactura, ...resto },
      );

  const guardar = (columna: string) => (i: Record<string, unknown>) => {
    const id = Number(i[columna]) === -1 ? 90 : Number(i[columna]);
    const fila: Fila = {
      id,
      TipoSolicitudID: String(i.TipoSolicitudID),
      Mes: Number(i.Mes),
      Ano: Number(i.Ano),
      Correlativos: String(i.Correlativos),
      NroFactura: typeof i.NroFactura === 'string' ? i.NroFactura : '',
      PDF: String(i.PDF),
      ClienteID: Number(i.ClienteID),
    };
    const actual = tabla.findIndex((f) => f.id === id);
    if (actual >= 0) tabla[actual] = fila;
    else tabla.push(fila);
    return { output: { Status: id } };
  };

  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [
      { ClienteID: 1, Cliente: 'Alfa', URLBotonEntrada: null, Activo: true },
      { ClienteID: 2, Cliente: 'Zeta', URLBotonEntrada: null, Activo: true },
    ],
    spu_SEL_Liquidaciones: lista('LiquidacionID'),
    spu_INS_Liquidacion: guardar('LiquidacionID'),
    spu_DEL_Liquidacion: () => ({ output: { Status: null } }),
    spu_SEL_FacturasEmitidas: lista('FacturasEmitidasID'),
    spu_INS_FacturaEmitida: guardar('FacturasEmitidasID'),
    spu_DEL_FacturaEmitida: () => ({ output: { Status: null } }),
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
    archivosClient: archivos.client,
  });
  return { app, fake, tabla, archivos };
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

describe('liquidaciones API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('lists the active client, newest period first, paged', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app).get('/api/liquidaciones?pageSize=10').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.items.map((d: { id: number }) => d.id)).toEqual([3, 2, 4]);
    expect(res.body.items[2]).toEqual({
      id: 4,
      producto: 'P',
      productoNombre: 'Primera Inscripción',
      mes: 1,
      ano: 2023,
      correlativos: '',
      nroFactura: '',
      pdf: 'c',
      enlacePdf: { nombre: 'c.pdf', ref: expect.any(String) as string },
    });
    expect(res.body.items[0].enlacePdf).toBeNull();
    expect(res.body.items[1].enlacePdf).toBeNull();
    // One call per page, in the shared bank folder; the row without PDF asks for nothing.
    expect(ctx.archivos.calls).toEqual([
      [
        { carpeta: 'DOCUMENTOS BANCO', nombre: 'b.pdf' },
        { carpeta: 'DOCUMENTOS BANCO', nombre: 'c.pdf' },
      ],
    ]);
    expect(ctx.fake.calls.find((c) => c.proc === 'spu_SEL_Liquidaciones')?.inputs).toEqual({
      TipoSolicitudID: '',
      Mes: -1,
      Ano: -1,
      Correlativo: '',
      ClienteID: 2,
    });
  });

  it('passes the filters to the procedure', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .get('/api/liquidaciones?producto=T&ano=2024&correlativo=11&orden=producto&dir=asc')
      .set('Cookie', cookie);
    expect(res.body.items.map((d: { id: number }) => d.id)).toEqual([2]);
    const bad = await request(ctx.app)
      .get('/api/liquidaciones?correlativo=1a&mes=13')
      .set('Cookie', cookie);
    expect(bad.status).toBe(400);
  });

  it('creates with the server-generated PDF name', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app)
      .post('/api/liquidaciones')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', mes: 6, ano: 2013, correlativos: '116, 117' });
    expect(res.status).toBe(201);
    expect(res.body.pdf).toBe('P2_Liquidacion_062013');
    expect(ctx.fake.calls.find((c) => c.proc === 'spu_INS_Liquidacion')?.inputs).toMatchObject({
      LiquidacionID: -1,
      ClienteID: 2,
    });
  });

  it('rejects an unknown field and another client record', async () => {
    const cookie = await sesion(ctx);
    const extra = await request(ctx.app)
      .post('/api/liquidaciones')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', mes: 6, ano: 2013, nroFactura: '1' });
    expect(extra.status).toBe(400);
    const ajeno = await request(ctx.app)
      .put('/api/liquidaciones/1')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', mes: 6, ano: 2013 });
    expect(ajeno.status).toBe(404);
    expect(ajeno.body.error.message).toBe('La liquidación no existe');
    expect(ctx.fake.calls.some((c) => c.proc === 'spu_INS_Liquidacion')).toBe(false);
  });

  it('lets profile 4 read but not write, and refuses profile 1', async () => {
    const cuatro = await sesion(ctx, '44.444.444-4');
    const leer = await request(ctx.app).get('/api/liquidaciones/2').set('Cookie', cuatro);
    expect(leer.status).toBe(200);
    const borrar = await request(ctx.app)
      .delete('/api/liquidaciones/2')
      .set(CSRF)
      .set('Cookie', cuatro);
    expect(borrar.status).toBe(403);

    const uno = await sesion(ctx, '22.222.222-2');
    const ver = await request(ctx.app).get('/api/liquidaciones/2').set('Cookie', uno);
    expect(ver.status).toBe(403);
  });
});

describe('facturas API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('filters by invoice number', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app).get('/api/facturas?nroFactura=700').set('Cookie', cookie);
    expect(res.body.items).toEqual([expect.objectContaining({ id: 2, nroFactura: '700' })]);
  });

  it('requires the invoice number and builds the PDF name with it', async () => {
    const cookie = await sesion(ctx);
    const sin = await request(ctx.app)
      .post('/api/facturas')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', mes: 6, ano: 2013 });
    expect(sin.status).toBe(400);

    const res = await request(ctx.app)
      .put('/api/facturas/3')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ producto: 'P', mes: 6, ano: 2013, nroFactura: '520', correlativos: '1, 2' });
    expect(res.status).toBe(200);
    expect(res.body.pdf).toBe('P2062013_520');
    expect(ctx.fake.calls.find((c) => c.proc === 'spu_INS_FacturaEmitida')?.inputs).toMatchObject({
      FacturasEmitidasID: 3,
      NroFactura: '520',
    });
  });

  it('deletes with the FacturaEmitidaID parameter', async () => {
    const cookie = await sesion(ctx);
    const res = await request(ctx.app).delete('/api/facturas/4').set(CSRF).set('Cookie', cookie);
    expect(res.status).toBe(204);
    expect(ctx.fake.calls.find((c) => c.proc === 'spu_DEL_FacturaEmitida')?.inputs).toEqual({
      FacturaEmitidaID: 4,
    });
  });
});
