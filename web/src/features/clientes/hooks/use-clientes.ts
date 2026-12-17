import { useQuery } from '@tanstack/react-query';
import { fetchClientes } from '../api/clientes-api';

export function useClientes(enabled = true) {
  return useQuery({
    queryKey: ['clientes'],
    queryFn: ({ signal }) => fetchClientes(signal),
    enabled,
    staleTime: 5 * 60_000,
  });
}
