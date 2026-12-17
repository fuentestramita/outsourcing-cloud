import type { Permiso } from '../auth/types';

/**
 * Everything that differs between two "document per period" screens (Liquidaciones, Facturas).
 * The API has the same idea in api/src/modules/documentos-periodo.
 */
export interface ConfigDocumentoPeriodo {
  /** Path in the API and in the web, e.g. "liquidaciones" → /api/liquidaciones and /liquidaciones. */
  recurso: string;
  /** The record has an invoice number (filter, column and required field). */
  conFactura: boolean;
  titulo: string;
  tituloDetalle: string;
  tituloNuevo: string;
  /** Label of the add button of the list, as in the ASP (e.g. "Agregar liquidación"). */
  botonAgregar: string;
  ayudaLista: (cliente: string) => string;
  textos: {
    sinDocumentos: string;
    sinResultados: string;
    guardado: string;
    eliminado: string;
    confirmarEliminar: string;
    soloLectura: string;
    noSeAbre: string;
  };
  permisos: { ver: Permiso; editar: Permiso; eliminar: Permiso };
}
