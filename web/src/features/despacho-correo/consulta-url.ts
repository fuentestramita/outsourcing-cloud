import {
  OPCIONES_PRODUCTO_REIMPRESION,
  PRIMER_ANO,
  TODOS_LOS_ANOS,
  type ConsultaReimpresion,
  type Filtros,
  type ProductoReimpresion,
} from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

/** As the ASP: every product and the current year. */
export function consultaInicial(hoy = new Date()): ConsultaReimpresion {
  return { producto: '', ano: hoy.getFullYear(), ppu: '', page: 1, pageSize: PAGINA_POR_DEFECTO };
}

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^-?\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

const esProducto = (valor: string | null): valor is ProductoReimpresion =>
  OPCIONES_PRODUCTO_REIMPRESION.some((o) => o.value === valor);

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaReimpresion {
  const inicial = consultaInicial(hoy);
  const producto = params.get('producto');
  const ano = params.get('ano') === String(TODOS_LOS_ANOS) ? TODOS_LOS_ANOS : undefined;
  const ppu = params.get('ppu') ?? '';
  const tamano = entero(params.get('pageSize'), 1, 100);
  return {
    producto: esProducto(producto) ? producto : inicial.producto,
    ano: ano ?? entero(params.get('ano'), PRIMER_ANO, hoy.getFullYear() + 1) ?? inicial.ano,
    ppu: /^[A-Za-z0-9]{0,6}$/.test(ppu) ? ppu.toUpperCase() : '',
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaReimpresion, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const clave of ['producto', 'ano', 'ppu', 'page', 'pageSize'] as const) {
    if (consulta[clave] !== inicial[clave]) params[clave] = String(consulta[clave]);
  }
  return params;
}

export const filtrosDe = ({ producto, ano, ppu }: ConsultaReimpresion): Filtros => ({
  producto,
  ano,
  ppu,
});
