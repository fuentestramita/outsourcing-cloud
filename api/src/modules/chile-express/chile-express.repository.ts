import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = 'spListaDocumentosChileExpress_v2';

const texto = z.string().nullable();

// spListaDocumentosChileExpress_v2 (db/scripts/038): documents marked ChileExpress = 1 of every
// client, with the fixed PRODUCTO, SERVICIO and PESO of the original.
const row = z.object({
  PRODUCTO: z.coerce.number(),
  SERVICIO: z.coerce.number(),
  DESTINO: texto,
  PESO: z.coerce.number(),
  DESTINATARIO: texto,
  CALLE: texto,
  NUMERO: texto,
  COMPLEMENTO: texto,
  REFERENCIA: texto,
});

export type ChileExpressRow = z.infer<typeof row>;

export interface ChileExpressRepository {
  lista(): Promise<ChileExpressRow[]>;
}

export function createChileExpressRepository(db: ProcExecutor): ChileExpressRepository {
  return {
    async lista() {
      const { rows } = await execProc(db, PROC);
      return rows.map((value) => parseRow(PROC, row, value));
    },
  };
}
