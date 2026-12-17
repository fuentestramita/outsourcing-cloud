import { PRIMER_ANO, type ConsultaContribuciones, type Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

/** As the ASP: current year and CUOTA. */
export function consultaInicial(hoy = new Date()): ConsultaContribuciones {
  return { ano: hoy.getFullYear(), tipo: 'cuota', page: 1, pageSize: PAGINA_POR_DEFECTO };
}

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaContribuciones {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  const tipo = params.get('tipo');
  return {
    ano: entero(params.get('ano'), PRIMER_ANO, hoy.getFullYear()) ?? inicial.ano,
    tipo: tipo === 'anual' || tipo === 'cuota' ? tipo : inicial.tipo,
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaContribuciones, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const clave of ['ano', 'tipo', 'page', 'pageSize'] as const) {
    if (consulta[clave] !== inicial[clave]) params[clave] = String(consulta[clave]);
  }
  return params;
}

export const filtrosDe = ({ ano, tipo }: ConsultaContribuciones): Filtros => ({ ano, tipo });
