import { esFechaValida } from '../../shared/lib/fecha';
import { PRIMER_ANO } from '../../shared/lib/periodo';
import { esProductoEntrega, TODOS, type ConsultaEntregas, type Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

/** As the ASP: Primera Inscripción and the current year. */
export const consultaInicial = (hoy = new Date()): ConsultaEntregas => ({
  producto: 'P',
  ano: hoy.getFullYear(),
  page: 1,
  pageSize: PAGINA_POR_DEFECTO,
});

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

const fecha = (valor: string | null) => (valor && esFechaValida(valor) ? valor : undefined);

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaEntregas {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  const producto = params.get('producto');
  const ano = params.get('ano');
  const consulta: ConsultaEntregas = {
    producto: esProductoEntrega(producto) ? producto : inicial.producto,
    ano: ano === TODOS ? TODOS : (entero(ano, PRIMER_ANO, hoy.getFullYear()) ?? inicial.ano),
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const nroEntrega = entero(params.get('nroEntrega'), 1, 999_999_999);
  if (nroEntrega) consulta.nroEntrega = nroEntrega;
  const fechaEntrega = fecha(params.get('fechaEntrega'));
  if (fechaEntrega) consulta.fechaEntrega = fechaEntrega;
  const fechaRecepcion = fecha(params.get('fechaRecepcion'));
  if (fechaRecepcion) consulta.fechaRecepcion = fechaRecepcion;
  return consulta;
}

/** As the ASP, it searches only with a delivery number or one of the dates. */
export const puedeBuscar = (c: ConsultaEntregas) =>
  c.nroEntrega !== undefined || c.fechaEntrega !== undefined || c.fechaRecepcion !== undefined;

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaEntregas, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== inicial[clave as keyof ConsultaEntregas]) {
      params[clave] = String(valor);
    }
  }
  return params;
}

const opcional = (valor: string | number | undefined) => (valor === undefined ? '' : String(valor));

export function filtrosDe(consulta: ConsultaEntregas): Filtros {
  return {
    producto: consulta.producto,
    ano: String(consulta.ano),
    nroEntrega: opcional(consulta.nroEntrega),
    fechaEntrega: opcional(consulta.fechaEntrega),
    fechaRecepcion: opcional(consulta.fechaRecepcion),
  };
}

/** New query from the filter form: back to page 1, keeping the page size. */
export function aplicarFiltros(actual: ConsultaEntregas, f: Filtros): ConsultaEntregas {
  const siguiente: ConsultaEntregas = {
    producto: esProductoEntrega(f.producto) ? f.producto : 'P',
    ano: f.ano === TODOS ? TODOS : Number(f.ano),
    page: 1,
    pageSize: actual.pageSize,
  };
  if (f.nroEntrega) siguiente.nroEntrega = Number(f.nroEntrega);
  if (f.fechaEntrega) siguiente.fechaEntrega = f.fechaEntrega;
  if (f.fechaRecepcion) siguiente.fechaRecepcion = f.fechaRecepcion;
  return siguiente;
}
