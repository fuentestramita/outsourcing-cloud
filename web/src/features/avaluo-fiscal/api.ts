import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { descargarArchivo, request } from '../../shared/lib/http';

/** Answer of GET /api/avaluo-fiscal. */
export const avaluoSchema = z.object({
  ppu: z.string(),
  nroOperacion: z.string(),
  avaluoFiscal: z.number().nullable(),
  tasa: z.number().nullable(),
  derechoMunicipal: z.number().nullable(),
});

export type Avaluo = z.infer<typeof avaluoSchema>;

const paginaSchema = z.object({
  items: z.array(avaluoSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export interface ConsultaAvaluo {
  page: number;
  pageSize: number;
}

export function useAvaluoFiscal(consulta: ConsultaAvaluo) {
  return useQuery({
    queryKey: ['avaluo-fiscal', consulta],
    queryFn: ({ signal }) =>
      request('/avaluo-fiscal', paginaSchema, { query: { ...consulta }, signal }),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useExportarAvaluoFiscal() {
  return useMutation({
    mutationFn: () => descargarArchivo('/avaluo-fiscal/excel', 'AvaluoFiscal.xlsx'),
  });
}
