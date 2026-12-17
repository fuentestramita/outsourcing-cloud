import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { request, requestVoid } from '../../shared/lib/http';
import {
  busquedaSchema,
  catalogosSchema,
  direccionSchema,
  modelosSchema,
  transferenciaSchema,
  type DatosTransferencia,
} from './schemas';

const BASE = '/transferencia';

const claves = {
  todas: ['transferencia'] as const,
  ppu: (ppu: string) => ['transferencia', 'ppu', ppu] as const,
  nueva: ['transferencia', 'nueva'] as const,
  catalogos: ['transferencia', 'catalogos'] as const,
  modelos: (marcaId: number) => ['transferencia', 'modelos', marcaId] as const,
};

const ruta = (ppu: string) => `${BASE}/${encodeURIComponent(ppu)}`;

export const transferenciaApi = {
  direccion: (rut: string) =>
    request(`${BASE}/direccion/${encodeURIComponent(rut)}`, direccionSchema),
};

/** The Transferencia of the active client with that plate, or the data of its Primera Inscripción. */
export function useBusquedaTransferencia(ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

export function useNuevaTransferencia() {
  return useQuery({
    queryKey: claves.nueva,
    queryFn: ({ signal }) => request(`${BASE}/formulario-nuevo`, transferenciaSchema, { signal }),
  });
}

export function useCatalogosTransferencia() {
  return useQuery({
    queryKey: claves.catalogos,
    queryFn: ({ signal }) => request(`${BASE}/catalogos`, catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

export function useModelos(marcaId: number | null) {
  return useQuery({
    queryKey: claves.modelos(marcaId ?? 0),
    queryFn: ({ signal }) =>
      request(`${BASE}/modelos/${String(marcaId ?? 0)}`, modelosSchema, { signal }),
    enabled: marcaId !== null,
    staleTime: Infinity,
  });
}

/** Creates (ppuActual null) or modifies the Transferencia of that plate. */
export function useGuardarTransferencia(ppuActual: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosTransferencia) =>
      ppuActual === null
        ? request(BASE, transferenciaSchema, { method: 'POST', body: datos })
        : request(ruta(ppuActual), transferenciaSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarTransferencia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ppu: string) => requestVoid(ruta(ppu), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** The PDFs of the saved Transferencia (pdf, pdfEntrega), if they exist on the file server. */
export function useArchivosTransferencia(ppu: string | null) {
  return useArchivos(
    [...claves.todas, 'archivos', ppu],
    ppu === null ? null : `${ruta(ppu)}/archivos`,
  );
}
