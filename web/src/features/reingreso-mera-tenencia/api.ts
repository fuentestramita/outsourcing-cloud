import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { request, requestVoid } from '../../shared/lib/http';
import {
  reingresoSchema,
  busquedaSchema,
  catalogosSchema,
  type DatosReingresoMeraTenencia,
} from './schemas';

const claves = {
  todas: ['reingresoMeraTenencia'] as const,
  ppu: (ppu: string) => ['reingresoMeraTenencia', 'ppu', ppu] as const,
  catalogos: ['reingresoMeraTenencia', 'catalogos'] as const,
};

const ruta = (ppu: string) => `/reingreso-mera-tenencia/${encodeURIComponent(ppu)}`;

export const reingresoMeraTenenciaApi = {
  buscar: (ppu: string) => request(ruta(ppu), busquedaSchema),
};

/** The Reingreso MT of the active client with that plate, or the data of its Transferencia. */
export function useBusquedaReingresoMeraTenencia(ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

export function useCatalogosReingresoMeraTenencia() {
  return useQuery({
    queryKey: claves.catalogos,
    queryFn: ({ signal }) =>
      request('/reingreso-mera-tenencia/catalogos', catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

/** Creates (ppuActual null) or modifies the Reingreso MT of that plate. */
export function useGuardarReingresoMeraTenencia(ppuActual: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosReingresoMeraTenencia) =>
      ppuActual === null
        ? request('/reingreso-mera-tenencia', reingresoSchema, { method: 'POST', body: datos })
        : request(ruta(ppuActual), reingresoSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarReingresoMeraTenencia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ppu: string) => requestVoid(ruta(ppu), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** The PDF of the saved Reingreso Mera Tenencia, if it exists on the file server. */
export function useArchivosReingresoMeraTenencia(ppu: string | null) {
  return useArchivos(
    [...claves.todas, 'archivos', ppu],
    ppu === null ? null : `${ruta(ppu)}/archivos`,
  );
}
