import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import {
  guardadoSchema,
  paginaContribucionesSchema,
  type CamposContribucion,
  type ConsultaContribuciones,
} from './schemas';

const CLAVE = 'contribuciones';

export function useContribuciones(consulta: ConsultaContribuciones) {
  return useQuery({
    queryKey: [CLAVE, consulta],
    queryFn: ({ signal }) =>
      request('/contribuciones', paginaContribucionesSchema, { query: { ...consulta }, signal }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export type FilaGuardar = CamposContribucion & { id: number };

export function useGuardarContribuciones() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (filas: FilaGuardar[]) =>
      request('/contribuciones', guardadoSchema, { method: 'PUT', body: { filas } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CLAVE] }),
  });
}
