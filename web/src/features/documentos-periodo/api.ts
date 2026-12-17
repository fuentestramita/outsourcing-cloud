import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, requestVoid } from '../../shared/lib/http';
import {
  documentoPeriodoSchema,
  paginaDocumentosPeriodoSchema,
  type ConsultaDocumentosPeriodo,
  type DocumentoPeriodo,
  type DocumentoPeriodoBody,
} from './schemas';

/** Calls of one "document per period" resource (e.g. "liquidaciones"). */
function documentosPeriodoApi(recurso: string) {
  const base = `/${recurso}`;
  const conSenal = (signal?: AbortSignal) => (signal ? { signal } : {});
  return {
    lista: (consulta: ConsultaDocumentosPeriodo, signal?: AbortSignal) =>
      request(base, paginaDocumentosPeriodoSchema, { query: { ...consulta }, ...conSenal(signal) }),
    obtener: (id: number, signal?: AbortSignal): Promise<DocumentoPeriodo> =>
      request(`${base}/${id}`, documentoPeriodoSchema, conSenal(signal)),
    crear: (datos: DocumentoPeriodoBody): Promise<DocumentoPeriodo> =>
      request(base, documentoPeriodoSchema, { method: 'POST', body: datos }),
    modificar: (id: number, datos: DocumentoPeriodoBody): Promise<DocumentoPeriodo> =>
      request(`${base}/${id}`, documentoPeriodoSchema, { method: 'PUT', body: datos }),
    eliminar: (id: number): Promise<void> => requestVoid(`${base}/${id}`, { method: 'DELETE' }),
  };
}

function claves(recurso: string) {
  return {
    todas: [recurso] as const,
    lista: (consulta: ConsultaDocumentosPeriodo) => [recurso, 'lista', consulta] as const,
    detalle: (id: number) => [recurso, 'detalle', id] as const,
  };
}

export function useDocumentosPeriodo(recurso: string, consulta: ConsultaDocumentosPeriodo) {
  return useQuery({
    queryKey: claves(recurso).lista(consulta),
    queryFn: ({ signal }) => documentosPeriodoApi(recurso).lista(consulta, signal),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useDocumentoPeriodo(recurso: string, id: number | null) {
  return useQuery({
    queryKey: claves(recurso).detalle(id ?? 0),
    queryFn: ({ signal }) => documentosPeriodoApi(recurso).obtener(id ?? 0, signal),
    enabled: id !== null,
  });
}

/** Creates (id null) or modifies a record. */
export function useGuardarDocumentoPeriodo(recurso: string, id: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DocumentoPeriodoBody) =>
      id === null
        ? documentosPeriodoApi(recurso).crear(datos)
        : documentosPeriodoApi(recurso).modificar(id, datos),
    onSuccess: (documento) => {
      queryClient.setQueryData(claves(recurso).detalle(documento.id), documento);
      void queryClient.invalidateQueries({ queryKey: claves(recurso).todas });
    },
  });
}

export function useEliminarDocumentoPeriodo(recurso: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => documentosPeriodoApi(recurso).eliminar(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: claves(recurso).detalle(id) });
      void queryClient.invalidateQueries({ queryKey: claves(recurso).todas });
    },
  });
}
