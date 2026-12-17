import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { request, requestVoid } from '../../shared/lib/http';
import {
  busquedaSchema,
  catalogosSchema,
  reingresoSchema,
  type BusquedaReingreso,
  type DatosReingreso,
} from './schemas';

const claves = {
  todas: ['reingreso'] as const,
  ppu: (ppu: string) => ['reingreso', 'ppu', ppu] as const,
  catalogos: ['reingreso', 'catalogos'] as const,
};

const ruta = (ppu: string) => `/reingreso/${encodeURIComponent(ppu)}`;

export const reingresoApi = {
  buscar: (ppu: string): Promise<BusquedaReingreso> => request(ruta(ppu), busquedaSchema),
};

/** The Reingreso of the active client with that plate (null = none), and the products of the plate. */
export function useBusquedaReingreso(ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

/** The PDF of the Reingreso, if it exists on the file server (asked apart: it does not delay the form). */
export function useArchivosReingreso(ppu: string | null) {
  return useArchivos(
    [...claves.todas, 'archivos', ppu],
    ppu === null ? null : `${ruta(ppu)}/archivos`,
  );
}

export function useCatalogosReingreso() {
  return useQuery({
    queryKey: claves.catalogos,
    queryFn: ({ signal }) => request('/reingreso/catalogos', catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

/** Creates (ppuActual null) or modifies the Reingreso of that plate. */
export function useGuardarReingreso(ppuActual: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosReingreso) =>
      ppuActual === null
        ? request('/reingreso', reingresoSchema, { method: 'POST', body: datos })
        : request(ruta(ppuActual), reingresoSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarReingreso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ppu: string) => requestVoid(ruta(ppu), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}
