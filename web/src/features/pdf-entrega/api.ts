import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';
import { request } from '../../shared/lib/http';
import type { ConsultaPdfEntrega } from './schemas';

/** Answer of GET /api/pdf-entrega: the name looked for and its link, if the file exists. */
const resultadoSchema = z.object({
  nombre: z.string(),
  enlace: enlaceArchivoSchema.nullable(),
});

/** Asked only once the user searched (the search lives in the URL). */
export function usePdfEntrega(consulta: ConsultaPdfEntrega | null) {
  return useQuery({
    queryKey: ['pdf-entrega', consulta],
    queryFn: ({ signal }) =>
      request('/pdf-entrega', resultadoSchema, { query: { ...consulta }, signal }),
    enabled: consulta !== null,
  });
}
