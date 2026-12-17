import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, requestVoid } from '../../shared/lib/http';
import { listaHorariosSchema, type GuardarHorario } from './schemas';

const CLAVE = ['horarios'] as const;

/** Enabled users with their access schedule. */
export function useHorarios() {
  return useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => request('/horarios', listaHorariosSchema, { signal }),
  });
}

export function useGuardarHorario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, datos }: { id: number; datos: GuardarHorario }) =>
      requestVoid(`/horarios/${id}`, { method: 'PUT', body: datos }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  });
}
