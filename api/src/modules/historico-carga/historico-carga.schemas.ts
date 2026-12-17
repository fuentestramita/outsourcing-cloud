import { z } from 'zod';
import { claveFecha, fechaSchema } from '../../shared/fecha.js';
import { CODIGOS_PRODUCTO } from '../../shared/productos.js';

/** First year offered by the ASP filter. */
export const PRIMER_ANO = 2008;
/** The ASP offers load numbers 1 to 6. */
export const MAX_CORRELATIVO_CARGA = 6;

export const listaSchemas = {
  query: z
    .object({
      producto: z.enum(CODIGOS_PRODUCTO, { error: 'Producto no válido' }).optional(),
      // Required: "all years" means millions of rows for some clients (MIGRACION.md, lote 3).
      ano: z.coerce
        .number()
        .int()
        .min(PRIMER_ANO, 'Año no válido')
        .max(new Date().getFullYear() + 1, 'Año no válido')
        .default(() => new Date().getFullYear()),
      ppu: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{1,6}$/, 'Solo letras y números, hasta 6')
        .optional(),
      nroOperacion: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9-]{1,15}$/, 'Solo letras, números y guion, hasta 15')
        .optional(),
      nroFactura: z
        .string()
        .trim()
        .regex(/^\d{1,18}$/, 'Solo números, hasta 18 dígitos')
        .optional(),
      correlativo: z.coerce
        .number()
        .int()
        .min(1, 'Correlativo no válido')
        .max(MAX_CORRELATIVO_CARGA, 'Correlativo no válido')
        .optional(),
      desde: fechaSchema.optional(),
      hasta: fechaSchema.optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    .refine((q) => q.hasta === undefined || q.desde !== undefined, {
      path: ['desde'],
      error: 'Ingrese la fecha inicial',
    })
    .refine((q) => !q.desde || !q.hasta || claveFecha(q.desde) <= claveFecha(q.hasta), {
      path: ['hasta'],
      error: 'Debe ser igual o posterior a la fecha inicial',
    }),
};

export type ListaHistoricoQuery = z.output<typeof listaSchemas.query>;
