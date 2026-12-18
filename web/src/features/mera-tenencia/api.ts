import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { archivosSchema, useArchivos } from '../../shared/hooks/use-archivos';
import { z } from 'zod';
import { request, requestVoid } from '../../shared/lib/http';
import {
  busquedaSchema,
  catalogosSchema,
  contratoSchema,
  meraTenenciaSchema,
  type CrearContrato,
  type DatosMeraTenencia,
} from './schemas';

const BASE = '/mera-tenencia';

const claves = {
  todas: ['meraTenencia'] as const,
  registro: (id: number | null) => ['meraTenencia', 'registro', id] as const,
  ppu: (ppu: string) => ['meraTenencia', 'ppu', ppu] as const,
  contrato: (nro: string) => ['meraTenencia', 'contrato', nro] as const,
  nueva: ['meraTenencia', 'nueva'] as const,
  catalogos: ['meraTenencia', 'catalogos'] as const,
};

const ruta = (ppu: string) => `${BASE}/${encodeURIComponent(ppu)}`;
const rutaRegistro = (id: number) => `${BASE}/registro/${String(id)}`;
const rutaContrato = (nro: string) => `${BASE}/contrato/${encodeURIComponent(nro)}`;

export const meraTenenciaApi = {
  buscar: (ppu: string) => request(ruta(ppu), busquedaSchema),
  nombrePorRut: (rut: string) =>
    request(`${BASE}/nombre-rut/${encodeURIComponent(rut)}`, z.object({ nombre: z.string() })),
};

/** The Mera Tenencia of the active client with that plate, or the data of its Primera Inscripción. */
export function useBusquedaMeraTenencia(ppu: string | null) {
  return useQuery({
    queryKey: claves.ppu(ppu ?? ''),
    queryFn: ({ signal }) => request(ruta(ppu ?? ''), busquedaSchema, { signal }),
    enabled: ppu !== null,
  });
}

/** One Mera Tenencia of the active client by its ID. */
export function useMeraTenencia(id: number | null) {
  return useQuery({
    queryKey: claves.registro(id),
    queryFn: ({ signal }) => request(rutaRegistro(id ?? 0), meraTenenciaSchema, { signal }),
    enabled: id !== null,
  });
}

/** The plates of a contract and the data proposed for their Mera Tenencias. */
export function useContratoMeraTenencia(nroOperacion: string | null) {
  return useQuery({
    queryKey: claves.contrato(nroOperacion ?? ''),
    queryFn: ({ signal }) => request(rutaContrato(nroOperacion ?? ''), contratoSchema, { signal }),
    enabled: nroOperacion !== null,
  });
}

/** The data a new Mera Tenencia starts with (defaults of the active client). */
export function useNuevaMeraTenencia(enabled: boolean) {
  return useQuery({
    queryKey: claves.nueva,
    queryFn: ({ signal }) => request(`${BASE}/nueva`, meraTenenciaSchema, { signal }),
    enabled,
  });
}

export function useCatalogosMeraTenencia() {
  return useQuery({
    queryKey: claves.catalogos,
    queryFn: ({ signal }) => request(`${BASE}/catalogos`, catalogosSchema, { signal }),
    staleTime: Infinity,
  });
}

/** Creates (id null) or modifies that Mera Tenencia. */
export function useGuardarMeraTenencia(id: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosMeraTenencia) =>
      id === null
        ? request(BASE, meraTenenciaSchema, { method: 'POST', body: datos })
        : request(rutaRegistro(id), meraTenenciaSchema, { method: 'PUT', body: datos }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useEliminarMeraTenencia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => requestVoid(rutaRegistro(id), { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** "Crear Mera Tenencias": one per plate marked or typed in the list of the contract. */
export function useCrearContratoMeraTenencia(nroOperacion: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CrearContrato) =>
      request(rutaContrato(nroOperacion ?? ''), z.object({ creadas: z.number() }), {
        method: 'POST',
        body,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** "Copiar a Reingreso MT": creates the Reingreso Mera Tenencia from the saved one. */
export function useCopiarAReingreso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      request(`${rutaRegistro(id)}/copiar-reingreso`, z.object({ ppu: z.string() }), {
        method: 'POST',
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['reingresoMeraTenencia'] }),
  });
}

/** The PDFs of the saved Mera Tenencia (pdf, pdfContrato), if they exist on the file server. */
export function useArchivosMeraTenencia(id: number | null) {
  return useArchivos(
    [...claves.todas, 'archivos', id],
    id === null ? null : `${rutaRegistro(id)}/archivos`,
  );
}

const archivosContratoSchema = z.object({ ppus: archivosSchema });

/** The PDF "P<ppu>.pdf" of each plate of a contract, by plate (null = it does not exist). */
export function useArchivosContrato(nro: string | null) {
  return useQuery({
    queryKey: [...claves.todas, 'archivosContrato', nro],
    queryFn: ({ signal }) =>
      request(`${rutaContrato(nro ?? '')}/archivos`, archivosContratoSchema, { signal }),
    enabled: nro !== null,
  });
}
