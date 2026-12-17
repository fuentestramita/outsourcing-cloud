import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { paginaDigitacionSchema, type ConsultaDigitacion } from './schemas';

export function useReporteDigitacion(consulta: ConsultaDigitacion) {
  return useQuery({
    queryKey: ['reporte-digitacion', consulta],
    queryFn: ({ signal }) =>
      request('/reporte-digitacion', paginaDigitacionSchema, { query: { ...consulta }, signal }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
