import ExcelJS from 'exceljs';
import { pino } from 'pino';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { testEnv } from '../../test/app-env.js';
import { createFakeDb } from '../../test/fake-db.js';
import type { ReporteFlujoCaja } from './flujo-caja.service.js';

const users: Record<string, { UserID: number; Perfil: number }> = {
  '11.111.111-1': { UserID: 5, Perfil: 0 },
  '33.333.333-3': { UserID: 33, Perfil: 3 },
  '44.444.444-4': { UserID: 44, Perfil: 4 },
};

const servicio = (ClienteID: number, Mes: number, extra: Record<string, number>) => ({
  ClienteID,
  Cliente: 'x',
  Mes,
  Primera: null,
  MeraTenencia: null,
  Transferencia: null,
  Alzamiento: null,
  reingreso: null,
  ...extra,
});

const producto = (extra: Record<string, number>) => ({
  ClienteID: 1,
  Cliente: 'Alfa',
  Mes: 3,
  ValorTramita: 0,
  ValorNotaria: 0,
  ValorInscripcion: 0,
  ValorDespachoCorreo: 0,
  ValorCAV: 0,
  ValorTAG: 0,
  ValorConsultaPDF: 0,
  ValorTransferencia: 0,
  ValorAnotacion: 0,
  ValorReingreso: 0,
  ValorAlzamiento: 0,
  ImpuestoTGR: 0,
  ...extra,
});

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const costo = (id: number, Nombre: string, montos: number[]) => ({
  CostoAdicionalID: id,
  Nombre,
  ...Object.fromEntries(MESES.map((m, i) => [m, montos[i] ?? 0])),
});

function setup() {
  const fake = createFakeDb({
    spLogin: ({ Usuario }) => {
      const user = users[String(Usuario)];
      return user ? [{ ...user, UserName: Usuario, Nombre: 'Prueba', password: 'x' }] : [];
    },
    spInsertUserTrace: () => [],
    spValidaHorario: () => [{ '': true }],
    spListaClientes: () => [{ ClienteID: 1, Cliente: 'Alfa', URLBotonEntrada: null, Activo: 0 }],
    spListaClientesFlujo: () => [
      { ClienteID: 1, Cliente: 'Alfa', URLBotonEntrada: null },
      { ClienteID: 2, Cliente: 'Beta', URLBotonEntrada: null },
    ],
    spValoresServicio: () => [
      servicio(1, 3, { Primera: 2 }),
      servicio(2, 5, { Transferencia: 1.5 }),
      // Client 9 is not active: the ASP does not show it nor take its month for the UF.
      servicio(9, 7, { Primera: 1 }),
    ],
    spValoresReembolso: () => [
      {
        ClienteID: 1,
        Cliente: 'Alfa',
        Mes: 3,
        primera: 100,
        MeraTenencia: 0,
        Transferencia: 0,
        Alzamiento: 0,
        ValorNotaria: 700,
        ValorCAV: 1,
        DespachoCorrep: 1,
        ImpuestoTGR: 1,
      },
    ],
    spValoresProducto: ({ tipoSolicitudID }) =>
      tipoSolicitudID === 'P'
        ? [
            producto({
              ValorTramita: 2,
              ValorDespachoCorreo: 0.1,
              ValorNotaria: 1000,
              ValorTAG: 50,
            }),
          ]
        : [],
    spSelectValorUF: ({ Mes }) => ({
      output: { Valor: Mes === 3 ? 30_000 : Mes === 5 ? 31_000 : null },
    }),
    spInsertValorUF: () => ({ output: { Status: 0 } }),
    spListaCostosAdicionales: () => [costo(1, 'Arriendo', [10, 20]), costo(2, 'Luz', [])],
    spInsertCostoMensual: () => ({ output: { Status: 0 } }),
  });
  const app = createApp({
    env: testEnv,
    logger: pino({ level: 'silent' }),
    db: fake.executor,
    isDatabaseReady: () => true,
  });
  return { app, fake };
}

type Ctx = ReturnType<typeof setup>;
const CSRF = { 'X-Requested-With': 'tramita' };

async function login(ctx: Ctx, usuario = '11.111.111-1') {
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .set(CSRF)
    .send({ usuario, clave: 'x' });
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((v) => v.startsWith('tramita_sesion='));
  if (!cookie) throw new Error('no session cookie');
  return cookie.split(';')[0] ?? '';
}

const llamadas = (ctx: Ctx, proc: string) => ctx.fake.calls.filter((c) => c.proc === proc);

function binario(res: request.Response, callback: (error: Error | null, body: Buffer) => void) {
  const partes: Buffer[] = [];
  res.on('data', (parte: Buffer) => partes.push(parte));
  res.on('end', () => {
    callback(null, Buffer.concat(partes));
  });
}

describe('flujo de caja API', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('requires a session', async () => {
    const res = await request(ctx.app).get('/api/flujo-caja/costos');
    expect(res.status).toBe(401);
  });

  it('builds the report as the ASP: UF of each month, typed UF when there is none', async () => {
    const res = await request(ctx.app)
      .get('/api/flujo-caja/reporte')
      .query({ ano: 2024, uf: '35000' })
      .set('Cookie', await login(ctx));

    expect(res.status).toBe(200);
    const r = res.body as ReporteFlujoCaja;
    expect(r.meses).toHaveLength(12);
    expect(r.clientes).toEqual([
      { id: 1, nombre: 'Alfa' },
      { id: 2, nombre: 'Beta' },
    ]);
    // Cells: month outside, client inside. March / Alfa = index 4, May / Beta = index 9.
    const primera = r.servicio.filas[0];
    const transferencia = r.servicio.filas[2];
    expect(primera?.producto).toBe('Primera');
    expect(primera?.celdas[4]).toBe(60_000);
    expect(primera?.celdas[5]).toBeNull();
    expect(transferencia?.producto).toBe('Transferencia');
    expect(transferencia?.celdas[9]).toBe(46_500);
    expect(r.servicio.totalesMes[2]).toBe(60_000);
    expect(r.servicio.total).toBe(106_500);
    // The "Reingreso" row of the reimbursements shows ValorNotaria, as the ASP.
    expect(r.reembolso.filas.map((f) => f.producto)).toEqual([
      'Primera',
      'Mera Tenencia',
      'Transferencia',
      'Alzamiento',
      'Reingreso',
    ]);
    expect(r.reembolso.filas[4]?.celdas[4]).toBe(700);
    expect(r.reembolso.total).toBe(800);

    // Detail tables use the UF of the last month with records (May, 31.000).
    expect(r.productos.map((p) => p.titulo)).toEqual([
      'Primera Inscripción',
      'Transferencia',
      'Alzamiento',
      'Anotación MT',
      'Reingreso',
    ]);
    const tabla = r.productos[0];
    expect(tabla?.columnas.map((c) => c.titulo)).toEqual([
      'Servicio Tramita',
      'Notaria',
      'RNVM',
      'CAV',
      'Despacho Correo',
      'TAG',
      'Consulta PDF',
    ]);
    expect(tabla?.filas[0]).toMatchObject({
      numero: 1,
      cliente: 'Alfa',
      mes: 3,
      valores: { servicioTramita: 62_000, despachoCorreo: 3100, notaria: 1000, tag: 50 },
    });
    expect(tabla?.total).toBe(66_150);
    expect(r.productos[1]?.columnas.map((c) => c.titulo)).toContain('Impuesto TGR');

    expect(llamadas(ctx, 'spValoresServicio')[0]?.inputs).toEqual({
      ClienteID: -1,
      Mes: -1,
      AnoProceso: 2024,
    });
    expect(llamadas(ctx, 'spSelectValorUF')).toHaveLength(12);
  });

  it('filters by client and month', async () => {
    const res = await request(ctx.app)
      .get('/api/flujo-caja/reporte')
      .query({ ano: 2024, cliente: 1, mes: 3, uf: '35000,5' })
      .set('Cookie', await login(ctx));
    expect(res.status).toBe(400);

    const ok = await request(ctx.app)
      .get('/api/flujo-caja/reporte')
      .query({ ano: 2024, cliente: 1, mes: 3, uf: '35000.5' })
      .set('Cookie', await login(ctx));
    expect(ok.status).toBe(200);
    expect((ok.body as ReporteFlujoCaja).meses).toEqual([3]);
    expect(llamadas(ctx, 'spValoresProducto')[0]?.inputs).toMatchObject({
      ClienteID: 1,
      Mes: 3,
      AnoProceso: 2024,
    });
    expect(llamadas(ctx, 'spSelectValorUF').map((c) => c.inputs.Mes)).toEqual([3]);
  });

  it('requires the UF', async () => {
    const res = await request(ctx.app)
      .get('/api/flujo-caja/reporte')
      .query({ ano: 2024 })
      .set('Cookie', await login(ctx));
    expect(res.status).toBe(400);
    const { error } = res.body as { error: { details: { path: string }[] } };
    expect(error.details.map((d) => d.path)).toContain('query.uf');
  });

  it('shows the results only to profile 0', async () => {
    for (const usuario of ['33.333.333-3', '44.444.444-4']) {
      const cookie = await login(ctx, usuario);
      const reporte = await request(ctx.app)
        .get('/api/flujo-caja/reporte')
        .query({ uf: 1 })
        .set('Cookie', cookie);
      expect(reporte.status).toBe(403);
      const costos = await request(ctx.app)
        .get('/api/flujo-caja/costos')
        .query({ ano: 2024 })
        .set('Cookie', cookie);
      expect(costos.status).toBe(200);
    }
  });

  it('lists the additional costs of the year', async () => {
    const res = await request(ctx.app)
      .get('/api/flujo-caja/costos')
      .query({ ano: 2024 })
      .set('Cookie', await login(ctx, '44.444.444-4'));
    expect(res.body).toEqual({
      costos: [
        { id: 1, nombre: 'Arriendo', montos: [10, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { id: 2, nombre: 'Luz', montos: Array.from({ length: 12 }, () => 0) },
      ],
    });
    expect(llamadas(ctx, 'spListaCostosAdicionales')[0]?.inputs).toEqual({ Ano: 2024 });
  });

  it('saves only the months that changed', async () => {
    const montos = [10, 25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7];
    const res = await request(ctx.app)
      .put('/api/flujo-caja/costos')
      .set(CSRF)
      .set('Cookie', await login(ctx, '33.333.333-3'))
      .send({ ano: 2024, costos: [{ id: 1, montos }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ grabados: 2 });
    expect(llamadas(ctx, 'spInsertCostoMensual').map((c) => c.inputs)).toEqual([
      { CostoAdicionalID: 1, Mes: '02', Ano: '2024', Monto: 25 },
      { CostoAdicionalID: 1, Mes: '12', Ano: '2024', Monto: 7 },
    ]);
  });

  it('rejects unknown costs and invalid amounts', async () => {
    const cookie = await login(ctx);
    const desconocido = await request(ctx.app)
      .put('/api/flujo-caja/costos')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ano: 2024, costos: [{ id: 99, montos: Array.from({ length: 12 }, () => 0) }] });
    expect(desconocido.status).toBe(400);

    const decimales = await request(ctx.app)
      .put('/api/flujo-caja/costos')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ano: 2024, costos: [{ id: 1, montos: [1.5] }] });
    expect(decimales.status).toBe(400);
    expect(llamadas(ctx, 'spInsertCostoMensual')).toHaveLength(0);
  });

  it('saves the UF, also for "all months" as the ASP', async () => {
    const res = await request(ctx.app)
      .put('/api/flujo-caja/uf')
      .set(CSRF)
      .set('Cookie', await login(ctx))
      .send({ mes: -1, ano: 2024, valor: 37_000.25 });
    expect(res.status).toBe(204);
    expect(llamadas(ctx, 'spInsertValorUF')[0]?.inputs).toEqual({
      Mes: -1,
      Ano: 2024,
      Valor: 37_000.25,
    });
  });

  it('lets profile 4 only read', async () => {
    const cookie = await login(ctx, '44.444.444-4');
    const uf = await request(ctx.app)
      .put('/api/flujo-caja/uf')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ mes: 3, ano: 2024, valor: 1 });
    const costos = await request(ctx.app)
      .put('/api/flujo-caja/costos')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ ano: 2024, costos: [] });
    expect(uf.status).toBe(403);
    expect(costos.status).toBe(403);
  });

  it('exports the tables and the costs to one sheet', async () => {
    const res = await request(ctx.app)
      .get('/api/flujo-caja/excel')
      .query({ ano: 2024, uf: 35_000 })
      .set('Cookie', await login(ctx))
      .buffer(true)
      .parse(binario);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/FlujoCaja\d{8}\.xlsx/);
    const libro = new ExcelJS.Workbook();
    const contenido = res.body as Buffer;
    await libro.xlsx.load(
      contenido.buffer.slice(
        contenido.byteOffset,
        contenido.byteOffset + contenido.byteLength,
      ) as ArrayBuffer,
    );
    const hoja = libro.getWorksheet('Flujo de Caja');
    const primeras: unknown[] = [];
    hoja?.eachRow((fila) => primeras.push(fila.getCell(1).value));
    for (const titulo of [
      'Valores Servicio',
      'Valores Reembolso',
      'Primera Inscripción',
      'Anotación MT',
      'Costos Adicionales',
      'Total Anual',
    ]) {
      expect(primeras).toContain(titulo);
    }
  });
});
