import { esCodigoProducto } from '../../shared/lib/productos';
import { limpiarRut } from '../../shared/lib/rut';
import { filtrosSchema, TODOS, type Filtros, type FiltrosProducto } from './schemas';

/** The ASP shows 120 rows per page. */
export const TAMANOS_PAGINA = [30, 60, 120];
const PAGINA_POR_DEFECTO = 120;

export interface ConsultaProductos {
  filtros: FiltrosProducto;
  page: number;
  pageSize: number;
}

const anoActual = (hoy: Date) => String(hoy.getFullYear());

/** As the ASP: every product, the current year, every state. */
export const filtrosIniciales = (hoy = new Date()): Filtros => ({
  producto: '',
  soloAlerta: false,
  anos: [anoActual(hoy)],
  ppu: '',
  nroOperacion: '',
  tag: false,
  digitacionDesde: '',
  digitacionHasta: '',
  recepcionDesde: '',
  recepcionHasta: '',
  ingresoRnvmDesde: '',
  ingresoRnvmHasta: '',
  cargaBancoDesde: '',
  cargaBancoHasta: '',
  correlativoDesde: '',
  correlativoHasta: '',
  rut: '',
  correlativoCarga: '',
  nroDocumento: '',
  estados: [],
  origen: '',
  sla: '',
  solicitaDespacho: false,
  chkRut: false,
  chkEc: false,
  chkF88: false,
});

const lista = (valor: string | null) => (valor ? valor.split(',').filter(Boolean) : []);

/** Form values from the URL; invalid filters fall back to the defaults. */
export function filtrosDe(params: URLSearchParams, hoy = new Date()): Filtros {
  const inicial = filtrosIniciales(hoy);
  const leidos: Filtros = { ...inicial };
  for (const clave of Object.keys(inicial) as (keyof Filtros)[]) {
    const valor = params.get(clave);
    if (valor === null) continue;
    const actual = inicial[clave];
    if (typeof actual === 'boolean') Object.assign(leidos, { [clave]: valor === 'true' });
    else if (Array.isArray(actual)) Object.assign(leidos, { [clave]: lista(valor) });
    else Object.assign(leidos, { [clave]: valor });
  }
  if (!esCodigoProducto(leidos.producto)) leidos.producto = '';
  return filtrosSchema.safeParse(leidos).success ? leidos : inicial;
}

/** Filters as the API takes them; empty and default values are left out (shorter URL). */
export function filtrosApi(f: Filtros, hoy = new Date()): FiltrosProducto {
  const salida: FiltrosProducto = {};
  for (const [clave, valor] of Object.entries(f) as [keyof Filtros, Filtros[keyof Filtros]][]) {
    if (clave === 'anos' || clave === 'estados') continue;
    if (typeof valor === 'boolean') {
      if (valor) salida[clave] = 'true';
    } else if (typeof valor === 'string' && valor.trim() !== '') {
      salida[clave] = valor.trim();
    }
  }
  if (salida.ppu) salida.ppu = salida.ppu.toUpperCase();
  if (salida.rut) salida.rut = limpiarRut(salida.rut);
  const anos = f.anos.includes(TODOS) ? TODOS : f.anos.join(',');
  if (anos !== anoActual(hoy)) salida.anos = anos;
  if (f.estados.length > 0) salida.estados = f.estados.join(',');
  return salida;
}

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaProductos {
  const tamano = entero(params.get('pageSize'), 1, PAGINA_POR_DEFECTO);
  return {
    filtros: filtrosApi(filtrosDe(params, hoy), hoy),
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
}

/** URL parameters of a query (page and size only when they are not the default). */
export function escribirConsulta({ filtros, page, pageSize }: ConsultaProductos) {
  return {
    ...filtros,
    ...(page !== 1 ? { page: String(page) } : {}),
    ...(pageSize !== PAGINA_POR_DEFECTO ? { pageSize: String(pageSize) } : {}),
  };
}

/** Years applied: one year (as the labels need), several, or all. */
export const anosAplicados = (filtros: FiltrosProducto, hoy = new Date()) =>
  (filtros.anos ?? anoActual(hoy)).split(',');
