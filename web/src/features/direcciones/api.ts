import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { hayFiltro } from './consulta-url';
import { paginaDireccionesSchema, type ConsultaDirecciones } from './schemas';

export const direccionesApi = {
  buscar: (consulta: ConsultaDirecciones, signal?: AbortSignal) =>
    request('/direcciones', paginaDireccionesSchema, {
      query: { ...consulta },
      ...(signal ? { signal } : {}),
    }),
};

/** Searches only with a RUT or an operation number (the API requires one). */
export function useDirecciones(consulta: ConsultaDirecciones) {
  return useQuery({
    queryKey: ['direcciones', consulta],
    queryFn: ({ signal }) => direccionesApi.buscar(consulta, signal),
    enabled: hayFiltro(consulta),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}
