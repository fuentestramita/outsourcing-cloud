import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { descargarArchivo, request, requestVoid } from '../../shared/lib/http';
import {
  clientesSchema,
  costosSchema,
  grabadosSchema,
  reporteSchema,
  type ConsultaFlujoCaja,
} from './schemas';

const claves = {
  clientes: ['flujo-caja', 'clientes'] as const,
  reporte: (consulta: ConsultaFlujoCaja) => ['flujo-caja', 'reporte', consulta] as const,
  costos: (ano: number) => ['flujo-caja', 'costos', ano] as const,
};

/** Clients of the filter (spListaClientes, active or not, as the ASP). */
export function useClientesFlujo(habilitado: boolean) {
  return useQuery({
    queryKey: claves.clientes,
    queryFn: ({ signal }) => request('/flujo-caja/clientes', clientesSchema, { signal }),
    enabled: habilitado,
    staleTime: 10 * 60_000,
  });
}

/** The report runs once the filter has a UF (profile 0 only). */
export function useReporteFlujoCaja(consulta: ConsultaFlujoCaja, habilitado: boolean) {
  return useQuery({
    queryKey: claves.reporte(consulta),
    queryFn: ({ signal }) =>
      request('/flujo-caja/reporte', reporteSchema, { query: { ...consulta }, signal }),
    enabled: habilitado && consulta.uf !== undefined,
  });
}

export function useCostos(ano: number) {
  return useQuery({
    queryKey: claves.costos(ano),
    queryFn: ({ signal }) =>
      request('/flujo-caja/costos', costosSchema, { query: { ano }, signal }),
  });
}

export function useGrabarCostos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: { ano: number; costos: { id: number; montos: number[] }[] }) =>
      request('/flujo-caja/costos', grabadosSchema, { method: 'PUT', body: datos }),
    onSuccess: (_resultado, { ano }) =>
      void queryClient.invalidateQueries({ queryKey: claves.costos(ano) }),
  });
}

/** As the ASP, the UF typed in the filter is stored for the month (-1 = all months). */
export function useGrabarUf() {
  return useMutation({
    mutationFn: (datos: { mes: number; ano: number; valor: number }) =>
      requestVoid('/flujo-caja/uf', { method: 'PUT', body: datos }),
  });
}

export function useExportarFlujoCaja() {
  return useMutation({
    mutationFn: (consulta: ConsultaFlujoCaja) =>
      descargarArchivo('/flujo-caja/excel', 'FlujoCaja.xlsx', { query: { ...consulta } }),
  });
}
