import type { Permiso } from '../auth/types';

/**
 * Everything that differs between two "document per product" screens (Propuestas, Contratos…).
 * The API has the same idea in api/src/modules/documentos-producto.
 */
export interface ConfigDocumentoProducto {
  /** Path in the API and in the web, e.g. "propuestas" → /api/propuestas and /propuestas. */
  recurso: string;
  /** Title of the list, e.g. "Propuestas". */
  titulo: string;
  /** Title of the form for an existing document, e.g. "Propuesta". */
  tituloDetalle: string;
  /** Title of the form for a new document, e.g. "Nueva propuesta". */
  tituloNuevo: string;
  /** Help line of the list, with the active client's name. */
  ayudaLista: (cliente: string) => string;
  /** Singular and plural for counts, e.g. ["propuesta", "propuestas"]. */
  unidad: readonly [string, string];
  textos: {
    sinDocumentos: string;
    sinDocumentosProducto: string;
    guardado: string;
    eliminado: string;
    confirmarEliminar: string;
    soloLectura: string;
    noSeAbre: string;
  };
  permisos: { ver: Permiso; editar: Permiso; eliminar: Permiso };
}
