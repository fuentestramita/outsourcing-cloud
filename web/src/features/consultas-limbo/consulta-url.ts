import { claveFecha, esFechaValida } from '../../shared/lib/fecha';
import type { ConsultaReporte, Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

const dd = (n: number) => String(n).padStart(2, '0');

/** The current month, as the ASP: first and last day. */
export function consultaInicial(hoy = new Date()): ConsultaReporte {
  const mes = `${dd(hoy.getMonth() + 1)}/${String(hoy.getFullYear())}`;
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  return {
    desde: `01/${mes}`,
    hasta: `${dd(ultimo)}/${mes}`,
    page: 1,
    pageSize: PAGINA_POR_DEFECTO,
  };
}

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid falls back to the current month. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaReporte {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  const consulta: ConsultaReporte = {
    desde: esFechaValida(desde) ? desde : inicial.desde,
    hasta: esFechaValida(hasta) ? hasta : inicial.hasta,
    page: entero(params.get('page'), 1, 1_000_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  return claveFecha(consulta.desde) <= claveFecha(consulta.hasta)
    ? consulta
    : { ...consulta, desde: inicial.desde, hasta: inicial.hasta };
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaReporte, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== inicial[clave as keyof ConsultaReporte]) params[clave] = String(valor);
  }
  return params;
}

export const filtrosDe = ({ desde, hasta }: ConsultaReporte): Filtros => ({ desde, hasta });

/** New query from the filter form: back to page 1, keeping the page size. */
export const aplicarFiltros = (actual: ConsultaReporte, f: Filtros): ConsultaReporte => ({
  desde: f.desde,
  hasta: f.hasta,
  page: 1,
  pageSize: actual.pageSize,
});
