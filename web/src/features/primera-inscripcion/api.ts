import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useArchivos } from '../../shared/hooks/use-archivos';
import { request, requestVoid } from '../../shared/lib/http';
import {
  busquedaSchema,
  catalogosSchema,
  citSchema,
  clienteRutSchema,
  fichaSchema,
  modelosSchema,
  primeraInscripcionSchema,
  type DatosPrimeraInscripcion,
} from './schemas';

const BASE = '/primera-inscripcion';

/** Filtro of the ASP: PPU, N° Factura and RUT Factura. */
export interface FiltroBusqueda {
  ppu: string;
  factura: string;
  rutFactura: string;
}

const claves = {
  todas: ['primeraInscripcion'] as const,
  busqueda: (f: FiltroBusqueda) => ['primeraInscripcion', 'buscar', f] as const,
  id: (id: number) => ['primeraInscripcion', 'id', id] as const,
  nueva: ['primeraInscripcion', 'nueva'] as const,
  catalogos: ['primeraInscripcion', 'catalogos'] as const,
  modelos: (marcaId: number) => ['primeraInscripcion', 'modelos', marcaId] as const,
};

const rutaBusqueda = (f: FiltroBusqueda) => {
  const q = new URLSearchParams();
  if (f.ppu) q.set('ppu', f.ppu);
  if (f.factura) q.set('factura', f.factura);
  if (f.rutFactura) q.set('rutFactura', f.rutFactura);
  return `${BASE}/buscar?${q.toString()}`;
};

export const primeraInscripcionApi = {
  buscar: (f: FiltroBusqueda) => request(rutaBusqueda(f), busquedaSchema),
  cit: (codigo: string) => request(`${BASE}/cit/${encodeURIComponent(codigo)}`, citSchema),
  clientePorRut: (rut: string) =>
    request(`${BASE}/cliente-rut/${encodeURIComponent(rut)}`, clienteRutSchema),
};

export function useBusquedaPrimeraInscripcion(filtro: FiltroBusqueda | null) {
  return useQuery({
    queryKey: claves.busqueda(filtro ?? { ppu: '', factura: '', rutFactura: '' }),
    queryFn: ({ signal }) =>
      request(rutaBusqueda(filtro ?? { ppu: '', factura: '', rutFactura: '' }), busquedaSchema, {
        signal,
      }),
    enabled: filtro !== null,
  });
}

export function usePrimeraInscripcion(id: number | null) {
  return useQuery({
    queryKey: claves.id(id ?? 0),
    queryFn: ({ signal }) => request(`${BASE}/${String(id ?? 0)}`, fichaSchema, { signal }),
    enabled: id !== null,
  });
}

export function useNuevaPrimeraInscripcion(enabled: boolean) {
  return useQuery({
    queryKey: claves.nueva,
    queryFn: ({ signal }) => request(`${BASE}/nueva`, primeraInscripcionSchema, { signal }),
    enabled,
  });
}

export function useCatalogosPrimeraInscripcion() {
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

/** Creates (id null) or modifies the Primera Inscripción with that id. */
export function useGuardarPrimeraInscripcion(id: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosPrimeraInscripcion) =>
      id === null
        ? request(BASE, fichaSchema, { method: 'POST', body: datos })
        : request(`${BASE}/${String(id)}`, fichaSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarPrimeraInscripcion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => requestVoid(`${BASE}/${String(id)}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** The PDFs of the saved Primera Inscripción (pdf, pdfTag, pdfEntrega), if they exist. */
export function useArchivosPrimeraInscripcion(id: number | null) {
  return useArchivos(
    [...claves.todas, 'archivos', id],
    id === null ? null : `${BASE}/${String(id)}/archivos`,
  );
}
