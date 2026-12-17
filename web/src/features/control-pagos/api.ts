import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { descargarArchivo, request } from '../../shared/lib/http';
import { soloFiltros } from './consulta-url';
import {
  aMonto,
  asignadosSchema,
  paginaControlPagosSchema,
  type Cobro,
  type ConsultaControlPagos,
  type FiltrosControlPago,
  type Reembolso,
} from './schemas';

const claves = {
  todas: ['control-pagos'] as const,
  lista: (consulta: ConsultaControlPagos) => ['control-pagos', 'lista', consulta] as const,
};

export function useControlPagos(consulta: ConsultaControlPagos) {
  return useQuery({
    queryKey: claves.lista(consulta),
    queryFn: ({ signal }) =>
      request('/control-pagos', paginaControlPagosSchema, { query: { ...consulta }, signal }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export type ModoExcel = 'reembolso' | 'cobros';

export function useExportarControlPagos() {
  return useMutation({
    mutationFn: ({ modo, consulta }: { modo: ModoExcel; consulta: ConsultaControlPagos }) =>
      descargarArchivo(`/control-pagos/excel/${modo}`, 'ControlPagos.xlsx', {
        query: { ...soloFiltros(consulta) },
      }),
  });
}

/** Assignments apply to every row of the list with these filters, not only the visible page. */
export function useAsignarReembolso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ filtros, datos }: { filtros: FiltrosControlPago; datos: Reembolso }) =>
      request('/control-pagos/reembolso', asignadosSchema, {
        method: 'POST',
        body: { filtros, datos: { ...datos, monto: aMonto(datos.monto) } },
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

export function useAsignarCobro() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ filtros, datos }: { filtros: FiltrosControlPago; datos: Cobro }) =>
      request('/control-pagos/cobro', asignadosSchema, {
        method: 'POST',
        body: { filtros, datos: { ...datos, monto: aMonto(datos.monto) } },
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}
