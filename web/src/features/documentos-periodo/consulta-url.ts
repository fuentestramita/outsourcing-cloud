import { PRIMER_ANO } from '../../shared/lib/periodo';
import { esCodigoProducto } from '../../shared/lib/productos';
import { ORDENES, type ConsultaDocumentosPeriodo, type Filtros, type Orden } from './schemas';

export const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

export const CONSULTA_INICIAL: ConsultaDocumentosPeriodo = {
  orden: 'periodo',
  dir: 'desc',
  page: 1,
  pageSize: PAGINA_POR_DEFECTO,
};

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid falls back to its default. */
export function leerConsulta(params: URLSearchParams): ConsultaDocumentosPeriodo {
  const producto = params.get('producto');
  const orden = params.get('orden');
  const tamano = entero(params.get('pageSize'), 1, 100);
  const consulta: ConsultaDocumentosPeriodo = {
    ...CONSULTA_INICIAL,
    orden: ORDENES.includes(orden as Orden) ? (orden as Orden) : CONSULTA_INICIAL.orden,
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    page: entero(params.get('page'), 1, 100_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
  const mes = entero(params.get('mes'), 1, 12);
  const ano = entero(params.get('ano'), PRIMER_ANO, new Date().getFullYear() + 1);
  const correlativo = params.get('correlativo');
  const nroFactura = params.get('nroFactura')?.trim();
  if (esCodigoProducto(producto)) consulta.producto = producto;
  if (mes) consulta.mes = mes;
  if (ano) consulta.ano = ano;
  if (correlativo && /^\d{1,4}$/.test(correlativo)) consulta.correlativo = correlativo;
  if (nroFactura && nroFactura.length <= 20) consulta.nroFactura = nroFactura;
  return consulta;
}

/** URL parameters of a query; defaults are left out to keep the URL short. */
export function escribirConsulta(consulta: ConsultaDocumentosPeriodo): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    const porDefecto = CONSULTA_INICIAL[clave as keyof ConsultaDocumentosPeriodo];
    if (valor !== undefined && valor !== porDefecto) params[clave] = String(valor);
  }
  return params;
}

export function filtrosDe(consulta: ConsultaDocumentosPeriodo): Filtros {
  return {
    producto: consulta.producto ?? '',
    mes: consulta.mes ? String(consulta.mes) : '',
    ano: consulta.ano ? String(consulta.ano) : '',
    correlativo: consulta.correlativo ?? '',
    nroFactura: consulta.nroFactura ?? '',
  };
}

/** New query from the filter form: back to page 1, keeping order and page size. */
export function aplicarFiltros(
  actual: ConsultaDocumentosPeriodo,
  filtros: Filtros,
): ConsultaDocumentosPeriodo {
  const siguiente: ConsultaDocumentosPeriodo = {
    orden: actual.orden,
    dir: actual.dir,
    page: 1,
    pageSize: actual.pageSize,
  };
  if (filtros.producto) siguiente.producto = filtros.producto;
  if (filtros.mes) siguiente.mes = Number(filtros.mes);
  if (filtros.ano) siguiente.ano = Number(filtros.ano);
  if (filtros.correlativo) siguiente.correlativo = filtros.correlativo;
  if (filtros.nroFactura) siguiente.nroFactura = filtros.nroFactura;
  return siguiente;
}
