import { useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { listaValijaSchema } from './schemas';

/** Primera Inscripción of the active client entered in the last 24 hours (the whole list). */
export function useReporteValija() {
  return useQuery({
    queryKey: ['reporte-valija'],
    queryFn: ({ signal }) => request('/reporte-valija', listaValijaSchema, { signal }),
  });
}
