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
import type { TipoTransferencia } from './tipos';

type Recurso = TipoTransferencia['recurso'];

const claves = {
  todas: (r: Recurso) => [r] as const,
  ppu: (r: Recurso, ppu: string) => [r, 'ppu', ppu] as const,
  nueva: (r: Recurso) => [r, 'nueva'] as const,
  // The position of 'catalogos' and 'modelos' matters: CampoLista refreshes them.
  catalogos: (r: Recurso) => [r, 'catalogos'] as const,
  modelos: (r: Recurso, marcaId: number) => [r, 'modelos', marcaId] as const,
};

const ruta = (r: Recurso, ppu: string) => `/${r}/${encodeURIComponent(ppu)}`;

export const transferenciaApi = {
  direccion: (r: Recurso, rut: string) =>
    request(`/${r}/direccion/${encodeURIComponent(rut)}`, direccionSchema),
};

/** The Transferencia of the active client with that plate, or the data of its Primera Inscripción. */
export function useBusquedaTransferencia(r: Recurso, ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(r, ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(r, ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

export function useNuevaTransferencia(r: Recurso) {
  return useQuery({
    queryKey: claves.nueva(r),
    queryFn: ({ signal }) => request(`/${r}/formulario-nuevo`, transferenciaSchema, { signal }),
  });
}

export function useCatalogosTransferencia(r: Recurso) {
  return useQuery({
    queryKey: claves.catalogos(r),
    queryFn: ({ signal }) => request(`/${r}/catalogos`, catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

export function useModelos(r: Recurso, marcaId: number | null) {
  return useQuery({
    queryKey: claves.modelos(r, marcaId ?? 0),
    queryFn: ({ signal }) =>
      request(`/${r}/modelos/${String(marcaId ?? 0)}`, modelosSchema, { signal }),
    enabled: marcaId !== null,
    staleTime: Infinity,
  });
}

/** Creates (ppuActual null) or modifies the Transferencia of that plate. */
export function useGuardarTransferencia(r: Recurso, ppuActual: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosTransferencia) =>
      ppuActual === null
        ? request(`/${r}`, transferenciaSchema, { method: 'POST', body: datos })
        : request(ruta(r, ppuActual), transferenciaSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas(r) }),
  });
}

export function useEliminarTransferencia(r: Recurso) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ppu: string) => requestVoid(ruta(r, ppu), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas(r) }),
  });
}

/** The PDFs of the saved Transferencia (pdf, pdfEntrega), if they exist on the file server. */
export function useArchivosTransferencia(r: Recurso, ppu: string | null) {
  return useArchivos(
    [...claves.todas(r), 'archivos', ppu],
    ppu === null ? null : `${ruta(r, ppu)}/archivos`,
  );
}
