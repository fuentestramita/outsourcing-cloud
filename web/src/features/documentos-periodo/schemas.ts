import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';
import { CODIGOS_PRODUCTO } from '../../shared/lib/productos';

/** Answer of the API. */
export const documentoPeriodoSchema = z.object({
  id: z.number(),
  producto: z.string(),
  productoNombre: z.string(),
  mes: z.number(),
  ano: z.number().nullable(),
  correlativos: z.string(),
  nroFactura: z.string(),
  pdf: z.string().nullable(),
});

export type DocumentoPeriodo = z.infer<typeof documentoPeriodoSchema>;

/** A row of the list: with the link to its PDF when the file exists. */
export const filaDocumentoPeriodoSchema = documentoPeriodoSchema.extend({
  enlacePdf: enlaceArchivoSchema.nullable(),
});

export type FilaDocumentoPeriodo = z.infer<typeof filaDocumentoPeriodoSchema>;

export const paginaDocumentosPeriodoSchema = z.object({
  items: z.array(filaDocumentoPeriodoSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const ORDENES = ['periodo', 'producto'] as const;
export type Orden = (typeof ORDENES)[number];

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaDocumentosPeriodo {
  producto?: string;
  mes?: number;
  ano?: number;
  correlativo?: string;
  nroFactura?: string;
  orden: Orden;
  dir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

/** Filter form (strings, as the controls give them). Same limits as the API. */
export const filtrosSchema = z.object({
  producto: z.string(),
  mes: z.string(),
  ano: z.string(),
  correlativo: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, 'Solo números, hasta 4 dígitos'),
  nroFactura: z.string().trim().max(20, 'Máximo 20 caracteres'),
});

export type Filtros = z.infer<typeof filtrosSchema>;

/** Body of create and update (api/src/modules/documentos-periodo/*.schemas.ts). */
export interface DocumentoPeriodoBody {
  producto: string;
  mes: number;
  ano: number;
  correlativos: string;
  nroFactura?: string;
}

const nroFactura = z
  .string()
  .trim()
  .min(1, 'Ingrese el número de factura')
  .max(20, 'Máximo 20 caracteres')
  .regex(/^[A-Za-z0-9-]+$/, 'Solo letras, números y guion');

/** Form schema; the invoice number is only validated where the screen has it. */
export function formSchema(conFactura: boolean) {
  return z.object({
    producto: z.enum(CODIGOS_PRODUCTO, { error: 'Seleccione un producto' }),
    mes: z.string().min(1, 'Seleccione un mes'),
    ano: z.string().min(1, 'Seleccione un año'),
    nroFactura: conFactura ? nroFactura : z.string(),
    correlativos: z.string().trim().max(128, 'Máximo 128 caracteres'),
    // Read-only: the API generates it when saving.
    pdf: z.string(),
  });
}

export type Formulario = z.infer<ReturnType<typeof formSchema>>;
