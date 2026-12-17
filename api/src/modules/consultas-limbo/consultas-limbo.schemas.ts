import { z } from 'zod';
import { claveFecha, fechaSchema } from '../../shared/fecha.js';

/** A missing date is the first or last day of the current month, as in the ASP. */
export const listaSchemas = {
  query: z
    .object({
      desde: fechaSchema.optional(),
      hasta: fechaSchema.optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    .refine((q) => !q.desde || !q.hasta || claveFecha(q.desde) <= claveFecha(q.hasta), {
      path: ['hasta'],
      error: 'Debe ser igual o posterior a la fecha inicial',
    }),
};

export type ListaConsultasQuery = z.output<typeof listaSchemas.query>;
