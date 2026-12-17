import { nombreProducto } from '../../shared/productos.js';
import { pdfEntrega, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import type { ControlEntregasRepository, EntregaRow } from './control-entregas.repository.js';
import type { ListaEntregasQuery } from './control-entregas.schemas.js';

export interface Entrega {
  producto: string;
  productoNombre: string;
  mes: number | null;
  ano: number | null;
  correlativo: number;
  /** Delivery PDF name; null without a delivery date. */
  pdf: string | null;
  /** Link to that PDF in the client's folder, only when the file exists. */
  enlacePdf: EnlaceArchivo | null;
}

export interface PaginaEntregas {
  items: Entrega[];
  total: number;
  page: number;
  pageSize: number;
}

type Comparador = (a: EntregaRow, b: EntregaRow) => number;

const porNumero = (a: number | null, b: number | null) => (a ?? 0) - (b ?? 0);
const porPeriodo: Comparador = (a, b) => porNumero(a.ano, b.ano) || porNumero(a.mes, b.mes);
const porCorrelativo: Comparador = (a, b) => a.correlativo - b.correlativo;
const porProducto: Comparador = (a, b) =>
  nombreProducto(a.producto).localeCompare(nombreProducto(b.producto), 'es');

// Ties are broken by the other columns (same direction) so the pages are always the same.
const comparadores: Record<ListaEntregasQuery['orden'], Comparador[]> = {
  periodo: [porPeriodo, porCorrelativo, porProducto],
  producto: [porProducto, porPeriodo, porCorrelativo],
  correlativo: [porCorrelativo, porPeriodo, porProducto],
};

export function ordenar(
  filas: EntregaRow[],
  orden: ListaEntregasQuery['orden'],
  dir: ListaEntregasQuery['dir'],
): EntregaRow[] {
  const signo = dir === 'asc' ? 1 : -1;
  const comparar = comparadores[orden];
  return [...filas].sort((a, b) => signo * comparar.reduce((r, c) => r || c(a, b), 0));
}

export function createControlEntregasService(
  repository: ControlEntregasRepository,
  archivos: ArchivosService,
) {
  return {
    /**
     * The procedure returns every delivery that matches; sorting and paging are done here
     * (up to ~5,000 rows per client in the local copy, ~1.4 s; a paged _v2 procedure is an option).
     */
    async lista(contexto: ContextoCliente, query: ListaEntregasQuery): Promise<PaginaEntregas> {
      const filas = await repository.lista({
        clienteId: contexto.clienteId,
        producto: query.producto ?? '',
        mes: query.mes,
        ano: query.ano,
        desde: query.desde,
        hasta: query.hasta,
      });
      const inicio = (query.page - 1) * query.pageSize;
      const pagina = ordenar(filas, query.orden, query.dir).slice(inicio, inicio + query.pageSize);
      const nombres = pagina.map(nombrePdfEntrega);
      const enlaces = await archivos.enlaces(
        contexto,
        nombres.map((nombre) => ({
          carpeta: contexto.carpeta,
          candidatos: nombre ? [nombre] : [],
        })),
      );
      return {
        items: pagina.map((fila, i) => ({
          producto: fila.producto,
          productoNombre: nombreProducto(fila.producto),
          mes: fila.mes,
          ano: fila.ano,
          correlativo: fila.correlativo,
          pdf: nombres[i] ?? null,
          enlacePdf: enlaces[i] ?? null,
        })),
        total: filas.length,
        page: query.page,
        pageSize: query.pageSize,
      };
    },
  };
}

/** <producto>E<correlativo>-<año>.pdf, the name lstPDFEntrega.asp looks for in the client's folder. */
export function nombrePdfEntrega({ producto, correlativo, ano }: EntregaRow): string | null {
  return ano ? pdfEntrega(producto, correlativo, ano) : null;
}

export type ControlEntregasService = ReturnType<typeof createControlEntregasService>;
