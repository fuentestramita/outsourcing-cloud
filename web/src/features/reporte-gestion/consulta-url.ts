import { PRIMER_ANO } from '../../shared/lib/periodo';
import { esProductoGestion, TODOS, type ConsultaGestion, type Filtros } from './schemas';

/** As the ASP: every product, the current year and every month. */
export const consultaInicial = (hoy = new Date()): ConsultaGestion => ({
  producto: TODOS,
  ano: hoy.getFullYear(),
  mes: TODOS,
});

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

const producto = (valor: string | null) => (esProductoGestion(valor) ? valor : TODOS);

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaGestion {
  const ano = params.get('ano');
  return {
    producto: producto(params.get('producto')),
    ano: ano === TODOS ? TODOS : (entero(ano, PRIMER_ANO, hoy.getFullYear()) ?? hoy.getFullYear()),
    mes: entero(params.get('mes'), 1, 12) ?? TODOS,
  };
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaGestion, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const clave of ['producto', 'ano', 'mes'] as const) {
    if (consulta[clave] !== inicial[clave]) params[clave] = String(consulta[clave]);
  }
  return params;
}

export const filtrosDe = (c: ConsultaGestion): Filtros => ({
  producto: c.producto,
  ano: String(c.ano),
  mes: String(c.mes),
});

export function aplicarFiltros(f: Filtros, hoy = new Date()): ConsultaGestion {
  return leerConsulta(new URLSearchParams({ ...f }), hoy);
}
