import { z } from 'zod';

export const listaSchemas = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(10).max(100).default(50),
  }),
};

export type ListaAvaluoQuery = z.output<typeof listaSchemas.query>;
