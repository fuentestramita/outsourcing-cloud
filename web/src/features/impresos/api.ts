import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { request, urlApi } from '../../shared/lib/http';

export const DOCUMENTOS_IMPRESO = [
  'solicitudPrimeraInscripcion',
  'solicitudTransferencia',
  'tgr23',
  'solicitudAlzamiento',
  'alzamiento',
  'solicitudMeraTenencia',
] as const;
export type DocumentoImpreso = (typeof DOCUMENTOS_IMPRESO)[number];

const notarioSchema = z.object({
  id: z.number(),
  nombre: z.string(),
  apellidoPaterno: z.string(),
  apellidoMaterno: z.string(),
  nombres: z.string(),
  calle: z.string(),
  numero: z.string(),
  complemento: z.string(),
  telefono: z.string(),
  ciudad: z.string(),
  rut: z.string(),
});

export const impresoSchema = z.object({
  documento: z.enum(DOCUMENTOS_IMPRESO),
  campos: z.record(z.string(), z.string()),
  notarios: z.array(notarioSchema),
  notarioId: z.number().nullable(),
});

export type Impreso = z.infer<typeof impresoSchema>;
export type NotarioImpreso = z.infer<typeof notarioSchema>;

/** Values of a printed form, by name (read only). */
export function useImpreso(documento: DocumentoImpreso, maestroId: number) {
  return useQuery({
    queryKey: ['impreso', documento, maestroId],
    queryFn: ({ signal }) =>
      request(`/impresos/${documento}/${String(maestroId)}`, impresoSchema, { signal }),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Blank official form used as background (the API checks the session). */
export const urlFondoImpreso = (nombre: string) => urlApi(`/impresos/fondos/${nombre}`);

/** Path of the print page of a form (outside the common layout). */
export const rutaImpreso = (documento: DocumentoImpreso, maestroId: number) =>
  `/impresos/${documento}/${String(maestroId)}`;
