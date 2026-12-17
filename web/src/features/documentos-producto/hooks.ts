import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CodigoProducto } from '../../shared/lib/productos';
import { documentosApi } from './api';
import type { DocumentoForm } from './schemas';

function claves(recurso: string) {
  return {
    todas: [recurso] as const,
    lista: (producto: CodigoProducto | undefined) => [recurso, 'lista', producto ?? ''] as const,
    detalle: (id: number) => [recurso, 'detalle', id] as const,
  };
}

export function useDocumentos(recurso: string, producto: CodigoProducto | undefined) {
  return useQuery({
    queryKey: claves(recurso).lista(producto),
    queryFn: ({ signal }) => documentosApi(recurso).lista(producto, signal),
  });
}

export function useDocumento(recurso: string, id: number | null) {
  return useQuery({
    queryKey: claves(recurso).detalle(id ?? 0),
    queryFn: ({ signal }) => documentosApi(recurso).obtener(id ?? 0, signal),
    enabled: id !== null,
  });
}

/** Creates (id null) or modifies a document. */
export function useGuardarDocumento(recurso: string, id: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DocumentoForm) =>
      id === null
        ? documentosApi(recurso).crear(datos)
        : documentosApi(recurso).modificar(id, datos),
    onSuccess: (documento) => {
      queryClient.setQueryData(claves(recurso).detalle(documento.id), documento);
      void queryClient.invalidateQueries({ queryKey: claves(recurso).todas });
    },
  });
}

export function useEliminarDocumento(recurso: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => documentosApi(recurso).eliminar(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: claves(recurso).detalle(id) });
      void queryClient.invalidateQueries({ queryKey: claves(recurso).todas });
    },
  });
}
