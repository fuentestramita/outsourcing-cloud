import { esFechaValida } from '../../shared/lib/fecha';
import { PRIMER_ANO } from '../../shared/lib/periodo';
import {
  esVista,
  TODOS_LOS_ANOS,
  type ConsultaControlPagos,
  type Filtros,
  type FiltrosControlPago,
} from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

/** As the ASP: the current year. */
export const consultaInicial = (hoy = new Date()): ConsultaControlPagos => ({
  ano: hoy.getFullYear(),
  page: 1,
  pageSize: PAGINA_POR_DEFECTO,
});

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

function texto(valor: string | null, patron: RegExp): string | undefined {
  const limpio = valor?.trim();
  return limpio && patron.test(limpio) ? limpio : undefined;
}

function fecha(valor: string | null): string | undefined {
  return valor && esFechaValida(valor) ? valor : undefined;
}

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaControlPagos {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  const ano = params.get('ano');
  const consulta: ConsultaControlPagos = {
    ano:
      ano === TODOS_LOS_ANOS
        ? TODOS_LOS_ANOS
        : (entero(ano, PRIMER_ANO, hoy.getFullYear() + 1) ?? inicial.ano),
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const producto = params.get('producto');
  if (esVista(producto)) consulta.producto = producto;
  const ppu = texto(params.get('ppu'), /^[A-Za-z0-9]{1,8}$/);
  if (ppu) consulta.ppu = ppu.toUpperCase();
  const nroOperacion = texto(params.get('nroOperacion'), /^[A-Za-z0-9-]{1,15}$/);
  if (nroOperacion) consulta.nroOperacion = nroOperacion;
  const opcionales = {
    recepcionDesde: fecha(params.get('recepcionDesde')),
    recepcionHasta: fecha(params.get('recepcionHasta')),
    correlativoDesde: entero(params.get('correlativoDesde'), 1, 99_999),
    correlativoHasta: entero(params.get('correlativoHasta'), 1, 99_999),
    entregaDesde: fecha(params.get('entregaDesde')),
    entregaHasta: fecha(params.get('entregaHasta')),
  };
  for (const [clave, valor] of Object.entries(opcionales)) {
    if (valor !== undefined) Object.assign(consulta, { [clave]: valor });
  }
  return consulta;
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaControlPagos, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== inicial[clave as keyof ConsultaControlPagos]) {
      params[clave] = String(valor);
    }
  }
  return params;
}

const opcional = (valor: string | number | undefined) => (valor === undefined ? '' : String(valor));

export function filtrosDe(consulta: ConsultaControlPagos): Filtros {
  return {
    producto: consulta.producto ?? '',
    ano: String(consulta.ano),
    ppu: opcional(consulta.ppu),
    nroOperacion: opcional(consulta.nroOperacion),
    recepcionDesde: opcional(consulta.recepcionDesde),
    recepcionHasta: opcional(consulta.recepcionHasta),
    correlativoDesde: opcional(consulta.correlativoDesde),
    correlativoHasta: opcional(consulta.correlativoHasta),
    entregaDesde: opcional(consulta.entregaDesde),
    entregaHasta: opcional(consulta.entregaHasta),
  };
}

/** Filters only: what the exports and the assignments take. */
export function soloFiltros({
  page: _page,
  pageSize: _size,
  ...filtros
}: ConsultaControlPagos): FiltrosControlPago {
  return filtros;
}

/** New query from the filter form: back to page 1, keeping the page size. */
export function aplicarFiltros(actual: ConsultaControlPagos, f: Filtros): ConsultaControlPagos {
  const siguiente: ConsultaControlPagos = {
    ano: f.ano === TODOS_LOS_ANOS ? TODOS_LOS_ANOS : Number(f.ano),
    page: 1,
    pageSize: actual.pageSize,
  };
  if (esVista(f.producto)) siguiente.producto = f.producto;
  if (f.ppu) siguiente.ppu = f.ppu.toUpperCase();
  if (f.nroOperacion) siguiente.nroOperacion = f.nroOperacion;
  if (f.recepcionDesde) siguiente.recepcionDesde = f.recepcionDesde;
  if (f.recepcionHasta) siguiente.recepcionHasta = f.recepcionHasta;
  if (f.correlativoDesde) siguiente.correlativoDesde = Number(f.correlativoDesde);
  if (f.correlativoHasta) siguiente.correlativoHasta = Number(f.correlativoHasta);
  if (f.entregaDesde) siguiente.entregaDesde = f.entregaDesde;
  if (f.entregaHasta) siguiente.entregaHasta = f.entregaHasta;
  return siguiente;
}
