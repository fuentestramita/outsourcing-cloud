import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { descargarArchivo, request } from '../../shared/lib/http';
import type { ConsultaProductos } from './consulta-url';
import {
  asignadosSchema,
  datosAsignacion,
  eliminadosSchema,
  estadosSchema,
  paginaProductosSchema,
  type Asignacion,
  type FiltrosProducto,
} from './schemas';

const claves = {
  todas: ['productos'] as const,
  estados: ['productos', 'estados'] as const,
  lista: (consulta: ConsultaProductos) => ['productos', 'lista', consulta] as const,
};

export function useProductos(consulta: ConsultaProductos) {
  return useQuery({
    queryKey: claves.lista(consulta),
    queryFn: ({ signal }) =>
      request('/productos', paginaProductosSchema, {
        query: { ...consulta.filtros, page: consulta.page, pageSize: consulta.pageSize },
        signal,
      }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

/** "Estado RNVM" options (spListaEstados). */
export function useEstadosProducto() {
  return useQuery({
    queryKey: claves.estados,
    queryFn: ({ signal }) => request('/productos/estados', estadosSchema, { signal }),
    select: (r) => r.items.map((e) => ({ value: String(e.id), label: e.nombre })),
    staleTime: Infinity,
  });
}

export type Exportacion = 'excel' | 'prett' | 'etiquetas';

const EXPORTACIONES: Record<Exportacion, { ruta: string; archivo: string }> = {
  excel: { ruta: '/productos/excel', archivo: 'Maestro.xlsx' },
  prett: { ruta: '/productos/excel-prett', archivo: 'Prett.xlsx' },
  etiquetas: { ruta: '/productos/etiquetas', archivo: 'Etiquetas.xlsx' },
};

/** Exports use the filters of the list, not only the visible page. */
export function useExportarProductos() {
  return useMutation({
    mutationFn: ({ tipo, filtros }: { tipo: Exportacion; filtros: FiltrosProducto }) =>
      descargarArchivo(EXPORTACIONES[tipo].ruta, EXPORTACIONES[tipo].archivo, { query: filtros }),
  });
}

export function useEliminarProductos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) =>
      request('/productos/eliminar', eliminadosSchema, { method: 'POST', body: { ids } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}

/** Assigns to every row of the list with these filters. */
export function useAsignarProductos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ filtros, datos }: { filtros: FiltrosProducto; datos: Asignacion }) =>
      request('/productos/asignar', asignadosSchema, {
        method: 'POST',
        body: { filtros, datos: datosAsignacion(datos) },
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: claves.todas }),
  });
}
