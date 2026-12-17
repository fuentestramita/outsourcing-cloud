import { ValidationError } from '../../shared/errors.js';
import type { TablaExcel } from '../../shared/excel.js';
import {
  PRODUCTOS_FLUJO,
  type ClienteFlujo,
  type CostoAdicional,
  type FlujoCajaRepository,
  type ProductoFlujo,
  type ValoresProducto,
} from './flujo-caja.repository.js';
import {
  MESES_DEL_ANO,
  type CostosAGrabar,
  type FiltrosReporte,
  type UfAGrabar,
} from './flujo-caja.schemas.js';

export const NOMBRES_MES = [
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
] as const;

/** Row titles of the two summary tables, as lstFlujoCaja.asp writes them. */
const TITULO_FILA: Record<ProductoFlujo, string> = {
  P: 'Primera',
  M: 'Mera Tenencia',
  T: 'Transferencia',
  A: 'Alzamiento',
  R: 'Reingreso',
};

/**
 * Summary table: one column per month and client (months outside, clients inside). A cell is null
 * when the client has no records that month, as the blank cells of the ASP.
 */
export interface Resumen {
  filas: { producto: string; celdas: (number | null)[]; total: number }[];
  totales: (number | null)[];
  totalesMes: number[];
  total: number;
}

export type ClaveProducto =
  | 'servicioTramita'
  | 'notaria'
  | 'rnvm'
  | 'cav'
  | 'despachoCorreo'
  | 'tag'
  | 'impuestoTgr'
  | 'consultaPdf';

export interface ColumnaProducto {
  clave: ClaveProducto;
  titulo: string;
  /** Decimals shown on screen (the ASP shows 2 in one column). */
  decimales: number;
}

export interface FilaProducto {
  numero: number;
  cliente: string;
  mes: number;
  valores: Partial<Record<ClaveProducto, number>>;
}

export interface TablaProducto {
  titulo: string;
  columnas: ColumnaProducto[];
  filas: FilaProducto[];
  totales: Partial<Record<ClaveProducto, number>>;
  total: number;
}

export interface ReporteFlujoCaja {
  meses: number[];
  clientes: ClienteFlujo[];
  servicio: Resumen;
  reembolso: Resumen;
  productos: TablaProducto[];
}

const col = (clave: ClaveProducto, titulo: string, decimales = 0): ColumnaProducto => ({
  clave,
  titulo,
  decimales,
});

const BASE = (decimalesCorreo = 0) => [
  col('servicioTramita', 'Servicio Tramita'),
  col('notaria', 'Notaria'),
  col('rnvm', 'RNVM'),
  col('cav', 'CAV'),
  col('despachoCorreo', 'Despacho Correo', decimalesCorreo),
];

/** Detail tables in the order and with the titles of the ASP. */
const TABLAS_PRODUCTO: { producto: ProductoFlujo; titulo: string; columnas: ColumnaProducto[] }[] =
  [
    {
      producto: 'P',
      titulo: 'Primera Inscripción',
      columnas: [...BASE(2), col('tag', 'TAG'), col('consultaPdf', 'Consulta PDF')],
    },
    {
      producto: 'T',
      titulo: 'Transferencia',
      columnas: [...BASE(), col('impuestoTgr', 'Impuesto TGR'), col('consultaPdf', 'Consulta PDF')],
    },
    {
      producto: 'A',
      titulo: 'Alzamiento',
      columnas: [...BASE(), col('consultaPdf', 'Consulta PDF')],
    },
    {
      producto: 'M',
      titulo: 'Anotación MT',
      columnas: [...BASE(), col('consultaPdf', 'Consulta PDF')],
    },
    {
      producto: 'R',
      titulo: 'Reingreso',
      columnas: [...BASE(), col('consultaPdf', 'Consulta PDF')],
    },
  ];

const suma = (valores: readonly (number | null | undefined)[]) =>
  valores.reduce<number>((total, v) => total + (v ?? 0), 0);

interface ValoresMes {
  clienteId: number;
  mes: number;
  valores: Record<ProductoFlujo, number>;
}

/** Summary table; `factor` turns UF into pesos for a month (1 for amounts already in pesos). */
function resumen(
  meses: number[],
  clientes: ClienteFlujo[],
  filas: ValoresMes[],
  factor: (mes: number) => number,
): Resumen {
  const buscar = (mes: number, clienteId: number) =>
    filas.find((f) => f.mes === mes && f.clienteId === clienteId);
  const celdas = (valor: (fila: ValoresMes, mes: number) => number) =>
    meses.flatMap((mes) =>
      clientes.map((c) => {
        const fila = buscar(mes, c.id);
        return fila ? valor(fila, mes) : null;
      }),
    );

  const filasResumen = PRODUCTOS_FLUJO.map((p) => {
    const valores = celdas((fila, mes) => fila.valores[p] * factor(mes));
    return { producto: TITULO_FILA[p], celdas: valores, total: suma(valores) };
  });
  const totales = celdas((fila, mes) =>
    suma(PRODUCTOS_FLUJO.map((p) => fila.valores[p] * factor(mes))),
  );
  const totalesMes = meses.map((_, i) =>
    suma(totales.slice(i * clientes.length, (i + 1) * clientes.length)),
  );
  return { filas: filasResumen, totales, totalesMes, total: suma(totales) };
}

function tablaProducto(
  definicion: (typeof TABLAS_PRODUCTO)[number],
  filas: ValoresProducto[],
  uf: number,
): TablaProducto {
  const claves = definicion.columnas.map((c) => c.clave);
  const filasTabla = filas.map((f, i) => {
    const todos: Record<ClaveProducto, number> = {
      servicioTramita: f.valorTramita * uf,
      notaria: f.valorNotaria,
      rnvm: f.valorInscripcion,
      cav: f.valorCAV,
      // Multiplied by the UF in every product (user decision; the ASP screen did not in two).
      despachoCorreo: f.valorDespachoCorreo * uf,
      tag: f.valorTAG,
      impuestoTgr: f.impuestoTGR,
      consultaPdf: f.valorConsultaPDF,
    };
    return {
      numero: i + 1,
      cliente: f.cliente,
      mes: f.mes,
      valores: Object.fromEntries(claves.map((k) => [k, todos[k]])),
    };
  });
  const totales = Object.fromEntries(
    claves.map((k) => [k, suma(filasTabla.map((f) => f.valores[k]))]),
  );
  return {
    titulo: definicion.titulo,
    columnas: definicion.columnas,
    filas: filasTabla,
    totales,
    total: suma(Object.values(totales)),
  };
}

export function createFlujoCajaService(repo: FlujoCajaRepository) {
  async function reporte(f: FiltrosReporte): Promise<ReporteFlujoCaja> {
    const filtro = { clienteId: f.cliente ?? -1, mes: f.mes ?? -1, ano: f.ano };
    const meses =
      f.mes === undefined ? Array.from({ length: MESES_DEL_ANO }, (_, i) => i + 1) : [f.mes];

    const [clientes, servicio, reembolso, ufs, ...productos] = await Promise.all([
      repo.clientesFlujo(filtro.clienteId),
      repo.servicio(filtro),
      repo.reembolso(filtro),
      Promise.all(meses.map((m) => repo.uf(m, f.ano))),
      ...TABLAS_PRODUCTO.map((t) => repo.producto(filtro, t.producto)),
    ]);

    // As the ASP: each month uses its stored UF, or the UF typed in the filter when it has none.
    const ufMes = (mes: number) => ufs[meses.indexOf(mes)] ?? f.uf;
    // The detail tables use one UF for every row: the one of the last month of the summary that
    // has records, or the typed UF (as the ASP, which keeps the last UF it read).
    const idsClientes = new Set(clientes.map((c) => c.id));
    const mesesConDatos = servicio.filter((s) => idsClientes.has(s.clienteId)).map((s) => s.mes);
    const ufProductos = mesesConDatos.length > 0 ? ufMes(Math.max(...mesesConDatos)) : f.uf;

    return {
      meses,
      clientes,
      servicio: resumen(meses, clientes, servicio, ufMes),
      reembolso: resumen(meses, clientes, reembolso, () => 1),
      productos: TABLAS_PRODUCTO.map((t, i) => tablaProducto(t, productos[i] ?? [], ufProductos)),
    };
  }

  async function grabarCostos({ ano, costos }: CostosAGrabar): Promise<{ grabados: number }> {
    const actuales = new Map((await repo.costos(ano)).map((c) => [c.id, c]));
    const desconocidos = costos.filter((c) => !actuales.has(c.id));
    if (desconocidos.length > 0) {
      throw new ValidationError(
        desconocidos.map((c) => ({
          path: 'body.costos',
          message: `Costo ${String(c.id)} no existe`,
        })),
      );
    }
    // Only the months that changed: the procedure inserts or updates each one.
    const cambios = costos.flatMap((c) =>
      c.montos
        .map((monto, i) => ({ id: c.id, mes: i + 1, monto }))
        .filter(({ monto, mes }) => actuales.get(c.id)?.montos[mes - 1] !== monto),
    );
    for (const c of cambios) await repo.grabarCosto(c.id, c.mes, ano, c.monto);
    return { grabados: cambios.length };
  }

  async function grabarUf({ mes, ano, valor }: UfAGrabar): Promise<void> {
    if (!(await repo.grabarUf(mes, ano, valor))) {
      throw new Error('spInsertValorUF returned an error status');
    }
  }

  return {
    reporte,
    grabarCostos,
    grabarUf,
    clientes: () => repo.clientes(),
    costos: async (ano: number) => ({ costos: await repo.costos(ano) }),
  };
}

export type FlujoCajaService = ReturnType<typeof createFlujoCajaService>;

/* ---------- Excel (lstFlujoCajaExcel.asp): the same tables, one under the other ---------- */

const nombreMes = (mes: number) => NOMBRES_MES[mes - 1] ?? String(mes);

function tablaResumen(titulo: string, r: Resumen, reporte: ReporteFlujoCaja): TablaExcel {
  const n = reporte.clientes.length;
  return {
    titulo,
    encabezados: [
      ['Mes', ...reporte.meses.map((m) => ({ texto: nombreMes(m), columnas: n })), ''],
      ['Producto', ...reporte.meses.flatMap(() => reporte.clientes.map((c) => c.nombre)), 'Total'],
    ],
    filas: r.filas.map((f) => [f.producto, ...f.celdas, f.total]),
    pie: [
      ['Total', ...r.totales, r.total],
      ['', ...r.totalesMes.map((t) => ({ valor: t, columnas: n })), ''],
    ],
  };
}

function tablaDetalle(t: TablaProducto): TablaExcel {
  return {
    titulo: t.titulo,
    encabezados: [['#', 'Cliente', 'Mes', ...t.columnas.map((c) => c.titulo)]],
    filas: t.filas.map((f) => [
      f.numero,
      f.cliente,
      f.mes,
      ...t.columnas.map((c) => f.valores[c.clave] ?? 0),
    ]),
    pie: [['', '', '', ...t.columnas.map((c) => t.totales[c.clave] ?? 0), t.total]],
  };
}

export function tablaCostos(costos: CostoAdicional[]): TablaExcel {
  const totales = NOMBRES_MES.map((_, i) => suma(costos.map((c) => c.montos[i])));
  return {
    titulo: 'Costos Adicionales',
    encabezados: [['Mes', ...NOMBRES_MES]],
    filas: costos.map((c) => [c.nombre, ...c.montos]),
    pie: [
      ['Total', ...totales],
      ['Total Anual', { valor: suma(totales), columnas: MESES_DEL_ANO }],
    ],
  };
}

export function tablasExcel(reporte: ReporteFlujoCaja, costos: CostoAdicional[]): TablaExcel[] {
  return [
    tablaResumen('Valores Servicio', reporte.servicio, reporte),
    tablaResumen('Valores Reembolso', reporte.reembolso, reporte),
    ...reporte.productos.map(tablaDetalle),
    tablaCostos(costos),
  ];
}
