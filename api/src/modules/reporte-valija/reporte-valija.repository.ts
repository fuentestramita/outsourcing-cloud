import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = 'spListadoValija_v2';

const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

// spListadoValija_v2 (db/scripts/034): Primera Inscripción of the client entered in the last 24 hours.
const row = z.object({
  MaestroID: z.coerce.number().int(),
  FECHA: texto,
  NROVALIJA: numero,
  DE: texto,
  EJECUTIVO: texto,
  SUCURSAL: texto,
  NROOPERACION: texto,
  PPU: texto,
  NROPLACAS: numero,
  PRODUCTO: texto,
  CORRELATIVOENTREGA: numero,
});

export type ValijaRow = z.infer<typeof row>;

export interface ReporteValijaRepository {
  lista(clienteId: number): Promise<ValijaRow[]>;
}

export function createReporteValijaRepository(db: ProcExecutor): ReporteValijaRepository {
  return {
    async lista(clienteId) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.Numeric(18, 0), value: clienteId },
      });
      return rows.map((value) => parseRow(PROC, row, value));
    },
  };
}
