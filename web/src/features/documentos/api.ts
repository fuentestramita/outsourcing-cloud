import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { descargarArchivo, request, requestVoid } from '../../shared/lib/http';
import { soloFiltros } from './consulta-url';
import {
  asignadosSchema,
  direccionSchema,
  documentoSchema,
  observacionesSchema,
  paginaDocumentosSchema,
  type ConsultaDocumentos,
  type DatosDocumento,
  type Documento,
} from './schemas';

const claves = {
  todas: ['documentos'] as const,
  lista: (consulta: ConsultaDocumentos) => ['documentos', 'lista', consulta] as const,
  detalle: (id: number) => ['documentos', 'detalle', id] as const,
  observaciones: ['documentos', 'observaciones'] as const,
};

export const documentosApi = {
  buscar: (nroOperacion: string): Promise<Documento> =>
    request('/documentos/buscar', documentoSchema, { query: { nroOperacion } }),
  direccion: async (rut: string) =>
    (await request('/documentos/direccion', direccionSchema, { query: { rut } })).direccion,
};

export function useDocumentos(consulta: ConsultaDocumentos) {
  return useQuery({
    queryKey: claves.lista(consulta),
    queryFn: ({ signal }) =>
      request('/documentos', paginaDocumentosSchema, { query: { ...consulta }, signal }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useDocumento(id: number | null) {
  return useQuery({
    queryKey: claves.detalle(id ?? 0),
    queryFn: ({ signal }) => request(`/documentos/${String(id)}`, documentoSchema, { signal }),
    enabled: id !== null,
  });
}

/** Links of the PDFs of a saved document: { pdfEntrega, pdfChileExpress }. */
export function useArchivosDocumento(id: number | null) {
  return useArchivos(
    [...claves.todas, 'archivos', id],
    id === null ? null : `/documentos/${String(id)}/archivos`,
  );
}

export function useObservacionesCorreo() {
  return useQuery({
    queryKey: claves.observaciones,
    queryFn: ({ signal }) => request('/documentos/observaciones', observacionesSchema, { signal }),
    select: (data) => data.items,
    staleTime: Infinity,
  });
}

/** Creates (id null) or modifies a document. */
export function useGuardarDocumento(id: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDocumento) =>
      id === null
        ? request('/documentos', documentoSchema, { method: 'POST', body: datos })
        : request(`/documentos/${String(id)}`, documentoSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarDocumento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => requestVoid(`/documentos/${String(id)}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: claves.detalle(id) });
      void queryClient.invalidateQueries({ queryKey: claves.todas });
    },
  });
}

export function useAsignarChileExpress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: { ids: number[]; claveCorreo: string }) =>
      request('/documentos/asignar-chileexpress', asignadosSchema, {
        method: 'POST',
        body: datos,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useExportarDocumentos() {
  return useMutation({
    mutationFn: (consulta: ConsultaDocumentos) =>
      descargarArchivo('/documentos/excel', 'Documentos.xlsx', {
        query: { ...soloFiltros(consulta) },
      }),
  });
}
