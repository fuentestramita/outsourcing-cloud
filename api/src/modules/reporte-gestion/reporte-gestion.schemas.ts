import { z } from 'zod';

/** Products of lstReporteGestion.asp, in the order it shows them. */
export const PRODUCTOS_GESTION = ['P', 'M', 'T', 'A'] as const;
export type ProductoGestion = (typeof PRODUCTOS_GESTION)[number];
export const PRIMER_ANO = 2008;
export const TODOS = 'todos';

export const reporteSchemas = {
  query: z.object({
    producto: z.enum([TODOS, ...PRODUCTOS_GESTION], { error: 'Producto no válido' }).default(TODOS),
    // As the ASP, "Todos" is offered although the procedure then finds nothing (it filters year = -1).
    ano: z
      .union([
        z.literal(TODOS),
        z.coerce
          .number()
          .int()
          .min(PRIMER_ANO, 'Año no válido')
          .max(new Date().getFullYear(), 'Año no válido'),
      ])
      .default(() => new Date().getFullYear()),
    mes: z
      .union([
        z.literal(TODOS),
        z.coerce.number().int().min(1, 'Mes no válido').max(12, 'Mes no válido'),
      ])
      .default(TODOS),
  }),
};

export type ReporteGestionQuery = z.output<typeof reporteSchemas.query>;
