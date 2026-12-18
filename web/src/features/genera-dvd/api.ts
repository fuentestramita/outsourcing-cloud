import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { descargaSchema, descargarEnPestana } from '../../shared/lib/archivos';
import { descargarArchivo, request } from '../../shared/lib/http';
import { filtrosApi, type Filtros } from './schemas';

/** Answer of POST /api/genera-dvd/zip. */
const zipSchema = z.object({
  registros: z.number(),
  archivos: z.number(),
  descarga: descargaSchema.nullable(),
});

export type ResultadoZip = z.infer<typeof zipSchema>;

export function useDescargarExcelDvd() {
  return useMutation({
    mutationFn: (filtros: Filtros) =>
      descargarArchivo('/genera-dvd/excel', 'GeneraDVD.xlsx', { query: filtrosApi(filtros) }),
  });
}

/**
 * The ZIP of the PDFs: the API answers a token of the file server, which the new tab posts to it
 * (the ZIP comes straight from the file server). Must be started inside the click.
 */
export function useDescargarZipDvd() {
  return useMutation({
    mutationFn: (filtros: Filtros) =>
      descargarEnPestana('de la descarga', () =>
        request('/genera-dvd/zip', zipSchema, { method: 'POST', body: filtrosApi(filtros) }),
      ),
  });
}
