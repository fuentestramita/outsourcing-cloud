import { z } from 'zod';
import { CODIGOS_PRODUCTO } from '../../shared/productos.js';

/** First year offered by the ASP forms. */
export const PRIMER_ANO = 2008;

const producto = z.enum(CODIGOS_PRODUCTO, { error: 'Seleccione un producto' });
const mes = z.coerce
  .number({ error: 'Seleccione un mes' })
  .int()
  .min(1, 'Mes no válido')
  .max(12, 'Mes no válido');
const ano = z.coerce
  .number({ error: 'Seleccione un año' })
  .int()
  .min(PRIMER_ANO, 'Año no válido')
  .max(new Date().getFullYear() + 1, 'Año no válido');
/** Invoice numbers end up in the PDF file name: letters, digits and "-" only. */
const nroFactura = z
  .string({ error: 'Ingrese el número de factura' })
  .trim()
  .min(1, 'Ingrese el número de factura')
  .max(20, 'Máximo 20 caracteres')
  .regex(/^[A-Za-z0-9-]+$/, 'Solo letras, números y guion');

export const ORDENES = ['periodo', 'producto'] as const;

export const listaQuery = z.object({
  producto: producto.optional(),
  mes: mes.optional(),
  ano: ano.optional(),
  // Free text in the table ("116 a la 142"); the procedure looks for "<n>," inside it.
  correlativo: z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, 'Solo números, hasta 4 dígitos')
    .optional(),
  nroFactura: z.string().trim().max(20, 'Máximo 20 caracteres').optional(),
  orden: z.enum(ORDENES).default('periodo'),
  dir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(50),
});

export type ListaDocumentosPeriodoQuery = z.output<typeof listaQuery>;

export const listaSchemas = { query: listaQuery };

export const idSchemas = {
  params: z.object({ id: z.coerce.number().int().positive().max(999_999_999) }),
};

const datosBase = z.object({
  producto,
  mes,
  ano,
  correlativos: z.string().trim().max(128, 'Máximo 128 caracteres').default(''),
});

const datosConFactura = datosBase.extend({ nroFactura });

/** Body of create and update: with or without NroFactura depending on the table. */
export type DatosDocumentoPeriodo = z.output<typeof datosBase> & { nroFactura?: string };

export function datosSchema(conFactura: boolean): z.ZodType<DatosDocumentoPeriodo> {
  return conFactura ? datosConFactura : datosBase.strict();
}
