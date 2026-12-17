import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fetchSesion, login, logout, seleccionarCliente } from '../api/auth-api';

export const sesionQueryKey = ['sesion'] as const;

/** Drops every cached query except the session: their data belonged to another user or client. */
function clearData(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sesionQueryKey[0] });
}

export function useSesion() {
  return useQuery({
    queryKey: sesionQueryKey,
    queryFn: ({ signal }) => fetchSesion(signal),
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: (sesion) => {
      clearData(queryClient);
      queryClient.setQueryData(sesionQueryKey, sesion);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      clearData(queryClient);
      queryClient.setQueryData(sesionQueryKey, null);
    },
  });
}

export function useSeleccionarCliente() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: seleccionarCliente,
    onSuccess: (sesion) => {
      clearData(queryClient);
      queryClient.setQueryData(sesionQueryKey, sesion);
    },
  });
}
