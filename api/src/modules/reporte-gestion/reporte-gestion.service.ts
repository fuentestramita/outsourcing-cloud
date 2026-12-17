import type {
  Conteos,
  FiltroGestion,
  MesSimple,
  ReporteGestionRepository,
} from './reporte-gestion.repository.js';
import {
  PRODUCTOS_GESTION,
  TODOS,
  type ProductoGestion,
  type ReporteGestionQuery,
} from './reporte-gestion.schemas.js';

export interface MesGestion {
  mes: number;
  conteos: Conteos;
  /** Transferencia only: the month split into "A Banco" and "A Cliente", as the ASP shows it. */
  detalle?: { aBanco: Conteos; aCliente: Conteos };
}

export interface SeccionGestion {
  producto: ProductoGestion;
  meses: MesGestion[];
  total: Conteos;
}

export interface ReporteGestion {
  /** Only the products with data, in the ASP order (as the ASP, an empty product shows nothing). */
  secciones: SeccionGestion[];
}

const CERO: Conteos = {
  solicitadas: 0,
  entregadas: 0,
  aceptadas: 0,
  ingresadas: 0,
  rechazadas: 0,
  reparos: 0,
};

const CAMPOS = Object.keys(CERO) as (keyof Conteos)[];

function sumar(a: Conteos, b: Conteos): Conteos {
  return Object.fromEntries(CAMPOS.map((c) => [c, a[c] + b[c]])) as unknown as Conteos;
}

const conteosDe = ({ mes: _mes, ...conteos }: MesSimple): Conteos => conteos;

/** The procedure has no ORDER BY: months are sorted here. */
const porMes = (a: { mes: number }, b: { mes: number }) => a.mes - b.mes;

function seccion(producto: ProductoGestion, meses: MesGestion[]): SeccionGestion {
  const ordenados = [...meses].sort(porMes);
  return {
    producto,
    meses: ordenados,
    total: ordenados.reduce((t, m) => sumar(t, m.conteos), CERO),
  };
}

export function createReporteGestionService(repository: ReporteGestionRepository) {
  async function leer(producto: ProductoGestion, f: FiltroGestion): Promise<SeccionGestion> {
    if (producto === 'T') {
      const meses = await repository.transferencia(f);
      return seccion(
        'T',
        meses.map((m) => ({
          mes: m.mes,
          // As the ASP: the month row adds "A Cliente" and "A Banco".
          conteos: sumar(m.aCliente, m.aBanco),
          detalle: { aBanco: m.aBanco, aCliente: m.aCliente },
        })),
      );
    }
    const meses = await repository.simple(producto, f);
    return seccion(
      producto,
      meses.map((m) => ({ mes: m.mes, conteos: conteosDe(m) })),
    );
  }

  return {
    async reporte(clienteId: number, q: ReporteGestionQuery): Promise<ReporteGestion> {
      const filtro: FiltroGestion = {
        clienteId,
        ano: q.ano === TODOS ? -1 : q.ano,
        mes: q.mes === TODOS ? -1 : q.mes,
      };
      const productos = q.producto === TODOS ? PRODUCTOS_GESTION : [q.producto];
      const secciones = await Promise.all(productos.map((p) => leer(p, filtro)));
      return { secciones: secciones.filter((s) => s.meses.length > 0) };
    },
  };
}

export type ReporteGestionService = ReturnType<typeof createReporteGestionService>;
