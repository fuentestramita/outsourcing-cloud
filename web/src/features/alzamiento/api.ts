import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { request, requestVoid } from '../../shared/lib/http';
import { alzamientoSchema, busquedaSchema, catalogosSchema, type DatosAlzamiento } from './schemas';

const claves = {
  todas: ['alzamiento'] as const,
  ppu: (ppu: string) => ['alzamiento', 'ppu', ppu] as const,
  catalogos: ['alzamiento', 'catalogos'] as const,
};

const ruta = (ppu: string) => `/alzamiento/${encodeURIComponent(ppu)}`;

export const alzamientoApi = {
  buscar: (ppu: string) => request(ruta(ppu), busquedaSchema),
};

/** The Alzamiento of the active client with that plate, or the data of its Transferencia. */
export function useBusquedaAlzamiento(ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

export function useCatalogosAlzamiento() {
  return useQuery({
    queryKey: claves.catalogos,
    queryFn: ({ signal }) => request('/alzamiento/catalogos', catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

/** Creates (ppuActual null) or modifies the Alzamiento of that plate. */
export function useGuardarAlzamiento(ppuActual: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosAlzamiento) =>
      ppuActual === null
        ? request('/alzamiento', alzamientoSchema, { method: 'POST', body: datos })
        : request(ruta(ppuActual), alzamientoSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarAlzamiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ppu: string) => requestVoid(ruta(ppu), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** The PDF of the saved Alzamiento, if it exists on the file server. */
export function useArchivosAlzamiento(ppu: string | null) {
  return useArchivos(
    [...claves.todas, 'archivos', ppu],
    ppu === null ? null : `${ruta(ppu)}/archivos`,
  );
}
