import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { descargarArchivo, request } from '../../shared/lib/http';

const resumenSchema = z.object({ total: z.number() });

/** How many documents the file will have. */
export function useResumenChileExpress() {
  return useQuery({
    queryKey: ['chile-express'],
    queryFn: ({ signal }) => request('/chile-express', resumenSchema, { signal }),
  });
}

export function useDescargarChileExpress() {
  return useMutation({
    mutationFn: () => descargarArchivo('/chile-express/excel', 'CHILEEXPRESS.xlsx'),
  });
}
