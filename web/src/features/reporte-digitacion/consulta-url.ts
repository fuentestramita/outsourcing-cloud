import { esFechaValida } from '../../shared/lib/fecha';
import type { ConsultaDigitacion, Filtros } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

const dos = (n: number) => String(n).padStart(2, '0');

/** As the ASP: from the first to the last day of the current month. */
export function consultaInicial(hoy = new Date()): ConsultaDigitacion {
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const mesAno = `${dos(hoy.getMonth() + 1)}/${String(hoy.getFullYear())}`;
  return {
    fechaInicio: `01/${mesAno}`,
    fechaFin: `${dos(ultimo)}/${mesAno}`,
    page: 1,
    pageSize: PAGINA_POR_DEFECTO,
  };
}

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

const fecha = (valor: string | null, porDefecto: string) =>
  valor && esFechaValida(valor) ? valor : porDefecto;

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaDigitacion {
  const inicial = consultaInicial(hoy);
  const tamano = entero(params.get('pageSize'), 1, 100);
  return {
    fechaInicio: fecha(params.get('fechaInicio'), inicial.fechaInicio),
    fechaFin: fecha(params.get('fechaFin'), inicial.fechaFin),
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaDigitacion, hoy = new Date()) {
  const inicial = consultaInicial(hoy);
  const params: Record<string, string> = {};
  for (const clave of ['fechaInicio', 'fechaFin', 'page', 'pageSize'] as const) {
    if (consulta[clave] !== inicial[clave]) params[clave] = String(consulta[clave]);
  }
  return params;
}

export const filtrosDe = ({ fechaInicio, fechaFin }: ConsultaDigitacion): Filtros => ({
  fechaInicio,
  fechaFin,
});
