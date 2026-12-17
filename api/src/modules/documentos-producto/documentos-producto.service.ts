import { NotFoundError } from '../../shared/errors.js';
import { nombreProducto, type CodigoProducto } from '../../shared/productos.js';
import type {
  DocumentoProductoRow,
  DocumentosProductoRepository,
} from './documentos-producto.repository.js';
import type { DatosDocumentoProducto } from './documentos-producto.schemas.js';

export interface DocumentoProducto {
  id: number;
  producto: string;
  productoNombre: string;
  descripcion: string;
  pdf: string | null;
}

export interface DocumentosProductoService {
  lista(clienteId: number, producto?: CodigoProducto): Promise<DocumentoProducto[]>;
  obtener(clienteId: number, id: number): Promise<DocumentoProducto>;
  crear(clienteId: number, datos: DatosDocumentoProducto): Promise<DocumentoProducto>;
  modificar(
    clienteId: number,
    id: number,
    datos: DatosDocumentoProducto,
  ): Promise<DocumentoProducto>;
  eliminar(clienteId: number, id: number): Promise<void>;
}

export interface OpcionesDocumentoProducto {
  /** Middle part of the PDF name, e.g. PROPUESTAS or CONTRATOANEXO. */
  etiquetaPdf: string;
  /** 404 message, e.g. "La propuesta no existe". */
  noEncontrado: string;
}

/** Rule of the ASP forms: <producto><ClienteID>_<etiqueta>_<descripción con _>. */
export function nombrePdf(
  etiqueta: string,
  producto: string,
  clienteId: number,
  descripcion: string,
): string {
  return `${producto}${clienteId}_${etiqueta}_${descripcion.replace(/ /g, '_')}`;
}

function toDocumento(row: DocumentoProductoRow): DocumentoProducto {
  return { ...row, productoNombre: nombreProducto(row.producto) };
}

/*
 * The procedures that work by id (read, update, delete) do not filter by client: every access by
 * id first checks that the document is in the active client's list.
 */
export function createDocumentosProductoService(
  repository: DocumentosProductoRepository,
  { etiquetaPdf, noEncontrado }: OpcionesDocumentoProducto,
): DocumentosProductoService {
  async function lista(clienteId: number, producto?: CodigoProducto) {
    const rows = await repository.lista(clienteId, producto ?? '');
    return rows.map(toDocumento).sort((a, b) => a.id - b.id);
  }

  async function obtener(clienteId: number, id: number) {
    const documento = (await lista(clienteId)).find((d) => d.id === id);
    if (!documento) throw new NotFoundError(noEncontrado);
    return documento;
  }

  async function guardar(clienteId: number, id: number | null, datos: DatosDocumentoProducto) {
    const guardado = await repository.guardar({
      id,
      clienteId,
      producto: datos.producto,
      descripcion: datos.descripcion,
      pdf: nombrePdf(etiquetaPdf, datos.producto, clienteId, datos.descripcion),
    });
    return obtener(clienteId, guardado);
  }

  return {
    lista,
    obtener,
    crear: (clienteId, datos) => guardar(clienteId, null, datos),
    async modificar(clienteId, id, datos) {
      await obtener(clienteId, id);
      return guardar(clienteId, id, datos);
    },
    async eliminar(clienteId, id) {
      await obtener(clienteId, id);
      await repository.eliminar(id);
    },
  };
}
