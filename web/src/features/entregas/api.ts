import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import type { ProductoEntrega } from './config';
import { entregadaSchema, entregaSchema, pendientesSchema } from './schemas';

const clave = (producto: ProductoEntrega) => ['entregas', producto] as const;

/** Rows of the active client pending delivery, with the last correlative of the year. */
export function usePendientesEntrega(producto: ProductoEntrega) {
  return useQuery({
    queryKey: clave(producto),
    queryFn: ({ signal }) => request(`/entregas/${producto}`, pendientesSchema, { signal }),
  });
}

/** Marks the rows as delivered with the correlative and the observations. */
export function useEntregar(producto: ProductoEntrega) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: { ids: number[]; correlativo: number; observaciones: string }) =>
      request(`/entregas/${producto}`, entregadaSchema, { method: 'POST', body: datos }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: clave(producto) }),
  });
}

/** A delivery already made, to print its sheet. */
export function useEntrega(producto: ProductoEntrega, ano: number, correlativo: number) {
  return useQuery({
    queryKey: [...clave(producto), ano, correlativo],
    queryFn: ({ signal }) =>
      request(`/entregas/${producto}/${String(ano)}/${String(correlativo)}`, entregaSchema, {
        signal,
      }),
  });
}
