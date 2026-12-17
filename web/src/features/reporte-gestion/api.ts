import { useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { reporteSchema, type ConsultaGestion } from './schemas';

export function useReporteGestion(consulta: ConsultaGestion) {
  return useQuery({
    queryKey: ['reporte-gestion', consulta],
    queryFn: ({ signal }) =>
      request('/reporte-gestion', reporteSchema, { query: { ...consulta }, signal }),
  });
}
