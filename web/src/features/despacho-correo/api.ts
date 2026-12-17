import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import {
  hojasSchema,
  paginaReimpresionSchema,
  pendientesSchema,
  type ConsultaReimpresion,
} from './schemas';

/** Pending sheets of every client; refreshed when coming back from the print window. */
export function usePendientes() {
  return useQuery({
    queryKey: ['despacho-correo', 'pendientes'],
    queryFn: ({ signal }) => request('/despacho-correo/pendientes', pendientesSchema, { signal }),
    refetchOnWindowFocus: true,
  });
}

export function useReimpresion(consulta: ConsultaReimpresion) {
  const { producto, ano, ppu, page, pageSize } = consulta;
  return useQuery({
    queryKey: ['despacho-correo', 'reimpresion', consulta],
    queryFn: ({ signal }) =>
      request('/despacho-correo/reimpresion', paginaReimpresionSchema, {
        query: { ...(producto ? { producto } : {}), ano, ppu, page, pageSize },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/**
 * Sheets to print: the mass print (no id) or one re-print. The API marks them as dispatched when
 * it answers, so it is a mutation, run once.
 */
export function useImprimirDespachos() {
  return useMutation({
    mutationFn: (id: number | undefined) =>
      request(
        id === undefined ? '/despacho-correo/masivo' : `/despacho-correo/reimpresion/${String(id)}`,
        hojasSchema,
        { method: 'POST' },
      ),
  });
}
