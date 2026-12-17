import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { puedeBuscar } from './consulta-url';
import { paginaEntregasSchema, type ConsultaEntregas } from './schemas';

export function useReporteEntregas(consulta: ConsultaEntregas) {
  return useQuery({
    queryKey: ['reporte-entregas', consulta],
    queryFn: ({ signal }) =>
      request('/reporte-entregas', paginaEntregasSchema, { query: { ...consulta }, signal }),
    // As the ASP, nothing is listed until a delivery number or a date is given.
    enabled: puedeBuscar(consulta),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
