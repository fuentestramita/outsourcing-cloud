import { z } from 'zod';
import { NOMBRES_LISTA } from './listas.config.js';

export const agregarSchemas = {
  params: z.object({ lista: z.enum(NOMBRES_LISTA, { error: 'Lista no válida' }) }),
  body: z.object({
    valor: z.string().trim().min(1, 'Ingrese un texto').max(128, 'Máximo 128 caracteres'),
    /** Only for modelos: a model belongs to a make. */
    marcaId: z.number().int().positive().optional(),
  }),
};

export type DatosAgregar = z.infer<typeof agregarSchemas.body>;
