import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { enlaceArchivoSchema } from '../lib/archivos';
import { request } from '../lib/http';

/** The PDFs of a record, by field (e.g. { pdf, pdfTag }): null when the file does not exist. */
export const archivosSchema = z.record(z.string(), enlaceArchivoSchema.nullable());

export type Archivos = z.infer<typeof archivosSchema>;

/**
 * The PDFs of a saved record (GET <path>, e.g. /reingreso/BCDF12/archivos). Asked apart from the
 * record so the form does not wait for the file server. `queryKey` goes under the module's key,
 * so saving the record refreshes them too. Without a path (new record) nothing is asked.
 */
export function useArchivos(queryKey: readonly unknown[], path: string | null) {
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => request(path ?? '', archivosSchema, { signal }),
    enabled: path !== null,
  });
}
