import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';

/** Answer of GET /api/control-entregas. */
export const entregaSchema = z.object({
  producto: z.string(),
  productoNombre: z.string(),
  mes: z.number().nullable(),
  ano: z.number().nullable(),
  correlativo: z.number(),
  pdf: z.string().nullable(),
  /** Only when the file exists. */
  enlacePdf: enlaceArchivoSchema.nullable(),
});

export type Entrega = z.infer<typeof entregaSchema>;

export const paginaEntregasSchema = z.object({
  items: z.array(entregaSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export type PaginaEntregas = z.infer<typeof paginaEntregasSchema>;

const correlativo = z
  .string()
  .trim()
  .regex(/^\d{0,4}$/, 'Solo números, hasta 4 dígitos');

/** Filter form: same limits as the API (api/src/modules/control-entregas/*.schemas.ts). */
export const filtrosSchema = z
  .object({
    producto: z.string(),
    mes: z.string(),
    ano: z.string(),
    desde: correlativo,
    hasta: correlativo,
  })
  .refine((f) => !f.desde || !f.hasta || Number(f.desde) <= Number(f.hasta), {
    path: ['hasta'],
    error: 'Debe ser mayor o igual que el correlativo inicial',
  });

export type Filtros = z.infer<typeof filtrosSchema>;

export const ORDENES = ['periodo', 'producto', 'correlativo'] as const;
export type Orden = (typeof ORDENES)[number];
export type Direccion = 'asc' | 'desc';

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaEntregas {
  producto?: string;
  mes?: number;
  ano?: number;
  desde?: number;
  hasta?: number;
  orden: Orden;
  dir: Direccion;
  page: number;
  pageSize: number;
}
