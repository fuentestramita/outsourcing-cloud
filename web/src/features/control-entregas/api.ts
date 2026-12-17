import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { paginaEntregasSchema, type ConsultaEntregas } from './schemas';

export const controlEntregasApi = {
  lista: (consulta: ConsultaEntregas, signal?: AbortSignal) =>
    request('/control-entregas', paginaEntregasSchema, {
      query: { ...consulta },
      ...(signal ? { signal } : {}),
    }),
};

export function useEntregas(consulta: ConsultaEntregas) {
  return useQuery({
    queryKey: ['control-entregas', consulta],
    queryFn: ({ signal }) => controlEntregasApi.lista(consulta, signal),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
