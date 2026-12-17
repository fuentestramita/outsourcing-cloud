import { z } from 'zod';
import { PRODUCTOS } from './cargas.js';
import { MAX_FILAS } from './hoja.js';

/** Fields of the multipart form (the file goes apart, in req.file). */
export const cargaSchemas = {
  body: z
    .object({
      producto: z.enum(PRODUCTOS, { error: 'Seleccione el producto' }),
      // Excel rows to load again, as JSON ("[5,8]"), only when forcing duplicates.
      forzar: z
        .string()
        .optional()
        .transform((valor, ctx) => {
          if (valor === undefined || valor === '') return undefined;
          try {
            return JSON.parse(valor) as unknown;
          } catch {
            ctx.addIssue({ code: 'custom', message: 'Filas no válidas' });
            return z.NEVER;
          }
        })
        .pipe(
          z
            .array(
              z
                .number()
                .int()
                .min(2)
                .max(MAX_FILAS + 1),
              { error: 'Filas no válidas' },
            )
            .min(1, 'Marque al menos un registro')
            .max(MAX_FILAS)
            .optional(),
        ),
    })
    .strict(),
};
