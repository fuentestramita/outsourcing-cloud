import { request, requestVoid } from '../../shared/lib/http';
import type { CodigoProducto } from '../../shared/lib/productos';
import {
  documentoSchema,
  listaDocumentosSchema,
  type DocumentoForm,
  type DocumentoProducto,
} from './schemas';

/** Calls of one "document per product" resource (e.g. "propuestas"). */
export function documentosApi(recurso: string) {
  const base = `/${recurso}`;
  return {
    lista: (producto: CodigoProducto | undefined, signal?: AbortSignal) =>
      request(base, listaDocumentosSchema, { query: { producto }, ...(signal ? { signal } : {}) }),
    obtener: (id: number, signal?: AbortSignal): Promise<DocumentoProducto> =>
      request(`${base}/${id}`, documentoSchema, signal ? { signal } : {}),
    crear: (datos: DocumentoForm): Promise<DocumentoProducto> =>
      request(base, documentoSchema, { method: 'POST', body: datos }),
    modificar: (id: number, datos: DocumentoForm): Promise<DocumentoProducto> =>
      request(`${base}/${id}`, documentoSchema, { method: 'PUT', body: datos }),
    eliminar: (id: number): Promise<void> => requestVoid(`${base}/${id}`, { method: 'DELETE' }),
  };
}
