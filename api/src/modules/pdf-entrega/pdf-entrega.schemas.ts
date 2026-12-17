import { z } from 'zod';
import { PRIMER_ANO } from '../control-entregas/control-entregas.schemas.js';

/** Products of the lstPDFEntrega.asp combo (no Despacho Correo). */
export const PRODUCTOS_ENTREGA = ['P', 'T', 'M', 'R', 'A', 'D'] as const;

export const buscarSchemas = {
  query: z
    .object({
      producto: z.enum(PRODUCTOS_ENTREGA, { error: 'Producto no válido' }),
      nroEntrega: z
        .string()
        .trim()
        .regex(/^\d{1,6}$/, 'Ingrese un número de hasta 6 dígitos')
        .transform(Number),
      ano: z.coerce
        .number({ error: 'Año no válido' })
        .int('Año no válido')
        .min(PRIMER_ANO, 'Año no válido')
        .max(new Date().getFullYear() + 1, 'Año no válido'),
    })
    .strict(),
};

export type BuscarPdfEntregaQuery = z.output<typeof buscarSchemas.query>;
