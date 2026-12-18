import { z } from 'zod';
import { fechaSchema } from '../../shared/fecha.js';

/** Products offered by lstReporteEntrega.asp (Transferencia a Banco and Alzamiento are commented out). */
export const PRODUCTOS_ENTREGA = ['P', 'T', 'R'] as const;
export type ProductoEntrega = (typeof PRODUCTOS_ENTREGA)[number];
export const PRIMER_ANO = 2008;
export const TODOS = 'todos';

const SIN_FILTRO = 'Ingrese Nro.Entrega, Fecha Entrega o Fecha Recepción Banco';

const producto = z.enum(PRODUCTOS_ENTREGA, { error: 'Producto no válido' });

const ano = z.coerce
  .number({ error: 'Año no válido' })
  .int('Año no válido')
  .min(PRIMER_ANO, 'Año no válido')
  .refine((v) => v <= new Date().getFullYear(), 'Año no válido');

const nroEntrega = z.coerce
  .number({ error: 'Ingrese un número' })
  .int('Ingrese un número entero')
  .min(1, 'Debe ser mayor que 0')
  .max(999_999_999, 'Máximo 9 dígitos');

/** One delivery: "Generar Word" and "Imprimir" need its number and one year. */
export const hojaSchemas = {
  params: z.object({ producto, ano, nroEntrega }),
};

export type HojaParams = z.output<typeof hojaSchemas.params>;

export const listaSchemas = {
  query: z
    .object({
      // As the ASP: Primera Inscripción and the current year are the first options.
      producto: producto.default('P'),
      ano: z.union([z.literal(TODOS), ano]).default(() => new Date().getFullYear()),
      nroEntrega: nroEntrega.optional(),
      fechaEntrega: fechaSchema.optional(),
      fechaRecepcion: fechaSchema.optional(),
      page: z.coerce.number().int().min(1).max(100_000).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    // As the ASP: it does not search without one of these filters.
    .refine(
      (q) =>
        q.nroEntrega !== undefined ||
        q.fechaEntrega !== undefined ||
        q.fechaRecepcion !== undefined,
      { path: ['nroEntrega'], error: SIN_FILTRO },
    ),
};

export type ListaEntregasQuery = z.output<typeof listaSchemas.query>;
