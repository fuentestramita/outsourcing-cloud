import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { paginaConsultasSchema, type ConsultaReporte } from './schemas';

export const consultasLimboApi = {
  lista: (consulta: ConsultaReporte, signal?: AbortSignal) =>
    request('/consultas-limbo', paginaConsultasSchema, {
      query: { ...consulta },
      ...(signal ? { signal } : {}),
    }),
};

export function useConsultasLimbo(consulta: ConsultaReporte) {
  return useQuery({
    queryKey: ['consultas-limbo', consulta],
    queryFn: ({ signal }) => consultasLimboApi.lista(consulta, signal),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
