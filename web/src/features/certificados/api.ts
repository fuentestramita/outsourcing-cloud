import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { request, urlApi } from '../../shared/lib/http';

export const TIPOS_CERTIFICADO = ['leasing', 'copec', 'tag'] as const;
export type TipoCertificado = (typeof TIPOS_CERTIFICADO)[number];

export const PRODUCTOS_CERTIFICADO = ['primeraInscripcion', 'transferencia'] as const;
export type ProductoCertificado = (typeof PRODUCTOS_CERTIFICADO)[number];

const firmaSchema = z.object({
  imagen: z.string(),
  lineas: z.array(z.object({ texto: z.string(), negrita: z.boolean().optional() })).optional(),
  margenSuperior: z.number().optional(),
});

export const certificadoSchema = z.object({
  tipo: z.enum(TIPOS_CERTIFICADO),
  fecha: z.string(),
  emisor: z.object({ nombre: z.string(), rut: z.string() }),
  encabezado: z
    .union([
      z.object({ texto: z.string() }),
      z.object({ imagen: z.string(), ancho: z.number().optional() }),
    ])
    .nullable(),
  nroFactura: z.string(),
  nroOperacion: z.string(),
  razonSocialCliente: z.string(),
  rutCliente: z.string(),
  vencimiento: z.string(),
  vehiculo: z.object({
    tipo: z.string(),
    marca: z.string(),
    modelo: z.string(),
    color: z.string(),
    ppu: z.string(),
  }),
  parrafos: z.array(z.string()),
  firmas: z.array(firmaSchema),
});

export type Certificado = z.infer<typeof certificadoSchema>;
export type Firma = z.infer<typeof firmaSchema>;

/**
 * The certificate of a record. It is a POST (the API adds 1 to the correlativo, as the ASP did
 * when the page opened): a query with no retries and no refetch, so it runs once per page.
 */
export function useCertificado(
  producto: ProductoCertificado,
  tipo: TipoCertificado,
  maestroId: number,
) {
  return useQuery({
    queryKey: ['certificado', producto, tipo, maestroId],
    queryFn: ({ signal }) =>
      request(`/certificados/${producto}/${tipo}`, certificadoSchema, {
        method: 'POST',
        body: { maestroId },
        signal,
      }),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** Header or signature image of the private templates (the API checks session and client). */
export const urlImagenCertificado = (nombre: string) =>
  urlApi(`/certificados/imagenes/${encodeURIComponent(nombre)}`);

/** Path of the print page of a certificate (outside the common layout). */
export const rutaCertificado = (
  producto: ProductoCertificado,
  tipo: TipoCertificado,
  maestroId: number,
) => `/certificados/${producto}/${tipo}/${String(maestroId)}`;

const masivosSchema = z.object({ certificados: z.array(certificadoSchema) });

/**
 * Certificados Masivos: Leasing and Copec of the first 120 records of the Productos filter. It does
 * not change data (no correlativo, as the ASP), but it is a heavy query: no retries or refetch.
 */
export function useCertificadosMasivos(filtros: Record<string, string>) {
  return useQuery({
    queryKey: ['certificados', 'masivos', filtros],
    queryFn: ({ signal }) =>
      request('/certificados/masivos', masivosSchema, { query: filtros, signal }),
    select: (r) => r.certificados,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Path of the Certificados Masivos page with the filters of the Productos list. */
export const rutaCertificadosMasivos = (filtros: Record<string, string>) =>
  `/certificados/masivos?${new URLSearchParams(filtros).toString()}`;
