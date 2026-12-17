import { esFechaValida } from '../../shared/lib/fecha';
import { formatearRut } from '../../shared/lib/rut';
import { esRutBuscable, type ConsultaDocumentos, type Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

export const consultaInicial = (): ConsultaDocumentos => ({
  page: 1,
  pageSize: PAGINA_POR_DEFECTO,
});

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid is left out. */
export function leerConsulta(params: URLSearchParams): ConsultaDocumentos {
  const tamano = entero(params.get('pageSize'), 1, 100);
  const consulta: ConsultaDocumentos = {
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const nroOperacion = params.get('nroOperacion')?.trim();
  if (nroOperacion && /^[A-Za-z0-9-]{1,15}$/.test(nroOperacion)) {
    consulta.nroOperacion = nroOperacion;
  }
  const rut = params.get('rut');
  if (rut && esRutBuscable(rut)) consulta.rut = formatearRut(rut);
  if (params.get('soloEntregados') === 'true') consulta.soloEntregados = true;
  const desde = params.get('desde');
  if (desde && esFechaValida(desde)) consulta.desde = desde;
  const hasta = params.get('hasta');
  if (hasta && esFechaValida(hasta)) consulta.hasta = hasta;
  return consulta;
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaDocumentos): Record<string, string> {
  const inicial = consultaInicial();
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== inicial[clave as keyof ConsultaDocumentos]) {
      params[clave] = String(valor);
    }
  }
  return params;
}

export function filtrosDe(consulta: ConsultaDocumentos): Filtros {
  return {
    nroOperacion: consulta.nroOperacion ?? '',
    rut: consulta.rut ?? '',
    soloEntregados: consulta.soloEntregados ?? false,
    desde: consulta.desde ?? '',
    hasta: consulta.hasta ?? '',
  };
}

/** Filters only, as the Excel export takes them. */
export function soloFiltros({ page: _page, pageSize: _size, ...filtros }: ConsultaDocumentos) {
  return filtros;
}

/** New query from the filter form: back to page 1, keeping the page size. */
export function aplicarFiltros(actual: ConsultaDocumentos, f: Filtros): ConsultaDocumentos {
  const siguiente: ConsultaDocumentos = { page: 1, pageSize: actual.pageSize };
  if (f.nroOperacion) siguiente.nroOperacion = f.nroOperacion;
  if (f.rut) siguiente.rut = formatearRut(f.rut);
  if (f.soloEntregados) siguiente.soloEntregados = true;
  if (f.desde) siguiente.desde = f.desde;
  if (f.hasta) siguiente.hasta = f.hasta;
  return siguiente;
}
