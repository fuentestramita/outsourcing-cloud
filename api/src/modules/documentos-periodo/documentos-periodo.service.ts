import { NotFoundError } from '../../shared/errors.js';
import {
  CARPETA_DOCUMENTOS_BANCO,
  pdfUnico,
  type ContextoCliente,
} from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import { nombreProducto } from '../../shared/productos.js';
import type {
  DocumentoPeriodoRow,
  DocumentosPeriodoRepository,
} from './documentos-periodo.repository.js';
import type {
  DatosDocumentoPeriodo,
  ListaDocumentosPeriodoQuery,
} from './documentos-periodo.schemas.js';

export interface DocumentoPeriodo extends DocumentoPeriodoRow {
  productoNombre: string;
}

/** A row of the list, with the link to its PDF when the file exists. */
export interface FilaDocumentoPeriodo extends DocumentoPeriodo {
  enlacePdf: EnlaceArchivo | null;
}

export interface PaginaDocumentosPeriodo {
  items: FilaDocumentoPeriodo[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OpcionesDocumentoPeriodo {
  /** PDF name the ASP form generated with its "?" button. */
  nombrePdf: (datos: DatosDocumentoPeriodo, clienteId: number) => string;
  /** 404 message, e.g. "La liquidación no existe". */
  noEncontrado: string;
}

/** Two-digit month, as the ASP combo values ("06"). */
export const mes2 = (mes: number) => String(mes).padStart(2, '0');

type Comparador = (a: DocumentoPeriodoRow, b: DocumentoPeriodoRow) => number;

const porPeriodo: Comparador = (a, b) => (a.ano ?? 0) - (b.ano ?? 0) || a.mes - b.mes;
const porProducto: Comparador = (a, b) =>
  nombreProducto(a.producto).localeCompare(nombreProducto(b.producto), 'es');
const porId: Comparador = (a, b) => a.id - b.id;

// Ties are broken by the other columns (same direction) so the pages are always the same.
const comparadores: Record<ListaDocumentosPeriodoQuery['orden'], Comparador[]> = {
  periodo: [porPeriodo, porProducto, porId],
  producto: [porProducto, porPeriodo, porId],
};

function toDocumento(row: DocumentoPeriodoRow): DocumentoPeriodo {
  return { ...row, productoNombre: nombreProducto(row.producto) };
}

/*
 * The procedures that work by id (update, delete) do not always filter by client: every access by
 * id first checks that the record is in the active client's list.
 */
export function createDocumentosPeriodoService(
  repository: DocumentosPeriodoRepository,
  { nombrePdf, noEncontrado }: OpcionesDocumentoPeriodo,
  archivos: ArchivosService,
) {
  async function obtener(clienteId: number, id: number): Promise<DocumentoPeriodo> {
    const filas = await repository.lista({
      clienteId,
      producto: '',
      mes: undefined,
      ano: undefined,
      correlativo: '',
      nroFactura: '',
    });
    const fila = filas.find((f) => f.id === id);
    if (!fila) throw new NotFoundError(noEncontrado);
    return toDocumento(fila);
  }

  async function guardar(clienteId: number, id: number | null, datos: DatosDocumentoPeriodo) {
    const guardado = await repository.guardar({
      id,
      clienteId,
      producto: datos.producto,
      mes: datos.mes,
      ano: datos.ano,
      correlativos: datos.correlativos,
      nroFactura: datos.nroFactura ?? '',
      pdf: nombrePdf(datos, clienteId),
    });
    return obtener(clienteId, guardado);
  }

  return {
    /** The procedure returns every match (hundreds per client): sorted and paged here. */
    async lista(
      contexto: ContextoCliente,
      query: ListaDocumentosPeriodoQuery,
    ): Promise<PaginaDocumentosPeriodo> {
      const filas = await repository.lista({
        clienteId: contexto.clienteId,
        producto: query.producto ?? '',
        mes: query.mes,
        ano: query.ano,
        correlativo: query.correlativo ?? '',
        nroFactura: query.nroFactura ?? '',
      });
      const signo = query.dir === 'asc' ? 1 : -1;
      const comparar = comparadores[query.orden];
      const ordenadas = [...filas].sort(
        (a, b) => signo * comparar.reduce((r, c) => r || c(a, b), 0),
      );
      const inicio = (query.page - 1) * query.pageSize;
      const pagina = ordenadas.slice(inicio, inicio + query.pageSize);
      // As the ASP list: "<PDF>.pdf" in the shared bank folder, linked only if it exists.
      const enlaces = await archivos.enlaces(
        contexto,
        pagina.map((fila) => ({
          carpeta: CARPETA_DOCUMENTOS_BANCO,
          candidatos: pdfUnico(fila.pdf),
        })),
      );
      return {
        items: pagina.map((fila, i) => ({ ...toDocumento(fila), enlacePdf: enlaces[i] ?? null })),
        total: filas.length,
        page: query.page,
        pageSize: query.pageSize,
      };
    },
    obtener,
    crear: (clienteId: number, datos: DatosDocumentoPeriodo) => guardar(clienteId, null, datos),
    async modificar(clienteId: number, id: number, datos: DatosDocumentoPeriodo) {
      await obtener(clienteId, id);
      return guardar(clienteId, id, datos);
    },
    async eliminar(clienteId: number, id: number) {
      await obtener(clienteId, id);
      await repository.eliminar(id);
    },
  };
}

export type DocumentosPeriodoService = ReturnType<typeof createDocumentosPeriodoService>;
