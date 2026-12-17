import { z } from 'zod';
import { productosEntrega } from './entregas.config.js';

/** Max rows in one delivery: far above the pending ones of any client. */
export const MAX_IDS = 5000;

/** ObservacionEntrega is varchar(800). */
export const MAX_OBSERVACIONES = 800;

const producto = z.enum(productosEntrega, { error: 'Producto no válido' });

const correlativo = z
  .number({ error: 'El Correlativo es inválido' })
  .int('El Correlativo es inválido')
  .positive('El Correlativo es inválido')
  .max(2_147_483_647, 'El Correlativo es inválido');

export const productoSchemas = {
  params: z.object({ producto }),
};

export const entregarSchemas = {
  params: z.object({ producto }),
  body: z
    .object({
      ids: z
        .array(z.number().int().positive().max(999_999_999_999), { error: 'Registros no válidos' })
        .min(1, 'Debe seleccionar al menos 1 fila para imprimir')
        .max(MAX_IDS, `Seleccione como máximo ${MAX_IDS} filas`)
        .transform((lista) => [...new Set(lista)]),
      correlativo,
      observaciones: z
        .string()
        .trim()
        .max(MAX_OBSERVACIONES, `Máximo ${MAX_OBSERVACIONES} caracteres`),
    })
    .strict(),
};

export const entregaSchemas = {
  params: z.object({
    producto,
    ano: z.coerce
      .number({ error: 'Año no válido' })
      .int('Año no válido')
      .min(2000, 'Año no válido')
      .max(9999, 'Año no válido'),
    correlativo: z.coerce.number().pipe(correlativo),
  }),
};
