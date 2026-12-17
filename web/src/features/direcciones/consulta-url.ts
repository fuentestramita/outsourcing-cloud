import { formatearRut } from '../../shared/lib/rut';
import { esRutBuscable, type ConsultaDirecciones, type Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

export const consultaInicial = (): ConsultaDirecciones => ({
  page: 1,
  pageSize: PAGINA_POR_DEFECTO,
});

export const hayFiltro = (c: ConsultaDirecciones) => Boolean(c.rut ?? c.nroOperacion);

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid is left out. */
export function leerConsulta(params: URLSearchParams): ConsultaDirecciones {
  const tamano = entero(params.get('pageSize'), 1, 100);
  const consulta: ConsultaDirecciones = {
    page: entero(params.get('page'), 1, 1_000_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const rut = params.get('rut')?.trim();
  if (rut && esRutBuscable(rut)) consulta.rut = formatearRut(rut);
  const nroOperacion = params.get('nroOperacion')?.trim();
  if (nroOperacion && /^[A-Za-z0-9-]{1,15}$/.test(nroOperacion)) {
    consulta.nroOperacion = nroOperacion;
  }
  return consulta;
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaDirecciones) {
  const inicial = consultaInicial();
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== inicial[clave as keyof ConsultaDirecciones]) {
      params[clave] = String(valor);
    }
  }
  return params;
}

export function filtrosDe(consulta: ConsultaDirecciones): Filtros {
  return { rut: consulta.rut ?? '', nroOperacion: consulta.nroOperacion ?? '' };
}

/** New query from the filter form: back to page 1, keeping the page size. */
export function aplicarFiltros(actual: ConsultaDirecciones, f: Filtros): ConsultaDirecciones {
  const siguiente: ConsultaDirecciones = { page: 1, pageSize: actual.pageSize };
  if (f.rut) siguiente.rut = formatearRut(f.rut);
  if (f.nroOperacion) siguiente.nroOperacion = f.nroOperacion;
  return siguiente;
}
