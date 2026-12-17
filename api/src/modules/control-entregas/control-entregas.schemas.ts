import { z } from 'zod';
import { CODIGOS_PRODUCTO } from '../../shared/productos.js';

/** First year offered by the ASP filter. */
export const PRIMER_ANO = 2008;

const correlativo = z.coerce
  .number({ error: 'Ingrese un número' })
  .int('Ingrese un número entero')
  .min(1, 'Debe ser mayor que 0')
  .max(9999, 'Máximo 4 dígitos');

export const ORDENES = ['periodo', 'producto', 'correlativo'] as const;

export const listaSchemas = {
  query: z
    .object({
      producto: z.enum(CODIGOS_PRODUCTO, { error: 'Producto no válido' }).optional(),
      mes: z.coerce.number().int().min(1).max(12, 'Mes no válido').optional(),
      ano: z.coerce
        .number()
        .int()
        .min(PRIMER_ANO, 'Año no válido')
        .max(new Date().getFullYear() + 1, 'Año no válido')
        .optional(),
      desde: correlativo.optional(),
      hasta: correlativo.optional(),
      orden: z.enum(ORDENES).default('periodo'),
      dir: z.enum(['asc', 'desc']).default('desc'),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    .refine((q) => q.desde === undefined || q.hasta === undefined || q.desde <= q.hasta, {
      path: ['hasta'],
      error: 'Debe ser mayor o igual que el correlativo inicial',
    }),
};

export type ListaEntregasQuery = z.output<typeof listaSchemas.query>;
