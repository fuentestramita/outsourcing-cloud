import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { paginaCargasSchema, type ConsultaHistorico } from './schemas';

export const historicoCargaApi = {
  lista: (consulta: ConsultaHistorico, signal?: AbortSignal) =>
    request('/historico-carga', paginaCargasSchema, {
      query: { ...consulta },
      ...(signal ? { signal } : {}),
    }),
};

export function useHistoricoCarga(consulta: ConsultaHistorico) {
  return useQuery({
    queryKey: ['historico-carga', consulta],
    queryFn: ({ signal }) => historicoCargaApi.lista(consulta, signal),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
