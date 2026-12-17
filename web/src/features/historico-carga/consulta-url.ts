import { esFechaValida } from '../../shared/lib/fecha';
import { PRIMER_ANO } from '../../shared/lib/periodo';
import { esCodigoProducto } from '../../shared/lib/productos';
import type { ConsultaHistorico, Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

export const consultaInicial = (hoy = new Date()): ConsultaHistorico => ({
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

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaHistorico {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  const consulta: ConsultaHistorico = {
    ano: entero(params.get('ano'), PRIMER_ANO, hoy.getFullYear() + 1) ?? inicial.ano,
    page: entero(params.get('page'), 1, 1_000_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const producto = params.get('producto');
  if (esCodigoProducto(producto)) consulta.producto = producto;
  const ppu = texto(params.get('ppu'), /^[A-Za-z0-9]{1,6}$/);
  if (ppu) consulta.ppu = ppu.toUpperCase();
  const nroOperacion = texto(params.get('nroOperacion'), /^[A-Za-z0-9-]{1,15}$/);
  if (nroOperacion) consulta.nroOperacion = nroOperacion;
  const nroFactura = texto(params.get('nroFactura'), /^\d{1,18}$/);
  if (nroFactura) consulta.nroFactura = nroFactura;
  const correlativo = entero(params.get('correlativo'), 1, 6);
  if (correlativo) consulta.correlativo = correlativo;
  const desde = params.get('desde');
  const hasta = params.get('hasta');
  if (desde && esFechaValida(desde)) {
    consulta.desde = desde;
    if (hasta && esFechaValida(hasta)) consulta.hasta = hasta;
  }
  return consulta;
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaHistorico, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== inicial[clave as keyof ConsultaHistorico]) {
      params[clave] = String(valor);
    }
  }
  return params;
}

export function filtrosDe(consulta: ConsultaHistorico): Filtros {
  return {
    producto: consulta.producto ?? '',
    ano: String(consulta.ano),
    ppu: consulta.ppu ?? '',
    nroOperacion: consulta.nroOperacion ?? '',
    nroFactura: consulta.nroFactura ?? '',
    correlativo: consulta.correlativo ? String(consulta.correlativo) : '',
    desde: consulta.desde ?? '',
    hasta: consulta.hasta ?? '',
  };
}

/** New query from the filter form: back to page 1, keeping the page size. */
export function aplicarFiltros(actual: ConsultaHistorico, f: Filtros): ConsultaHistorico {
  const siguiente: ConsultaHistorico = { ano: Number(f.ano), page: 1, pageSize: actual.pageSize };
  if (f.producto) siguiente.producto = f.producto;
  if (f.ppu) siguiente.ppu = f.ppu.toUpperCase();
  if (f.nroOperacion) siguiente.nroOperacion = f.nroOperacion;
  if (f.nroFactura) siguiente.nroFactura = f.nroFactura;
  if (f.correlativo) siguiente.correlativo = Number(f.correlativo);
  if (f.desde) siguiente.desde = f.desde;
  if (f.desde && f.hasta) siguiente.hasta = f.hasta;
  return siguiente;
}
