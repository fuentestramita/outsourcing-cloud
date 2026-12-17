import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * spListaConsultasCliente (checked with npm run db:describe): Limbo queries (trazaLimbo) of the
 * client's Limbo users between two dates, unordered.
 *   @ClienteID smallint, @FechaInicio varchar(10), @FechaTermino varchar(10) (dd/mm/aaaa, inclusive)
 *   → Nombre (client), NombreUsuario, Fecha ("dd/mm/aaaa hh:mm:ss"), Resultados, Consulta
 */
const PROC = 'spListaConsultasCliente';

const row = z.object({
  Nombre: z.string().nullable(),
  NombreUsuario: z.string().nullable(),
  Fecha: z.string().nullable(),
  Resultados: z.coerce.number().nullable(),
});

export type ConsultaRow = z.infer<typeof row>;

export interface ConsultasLimboRepository {
  lista(filtro: { clienteId: number; desde: string; hasta: string }): Promise<ConsultaRow[]>;
}

export function createConsultasLimboRepository(db: ProcExecutor): ConsultasLimboRepository {
  return {
    async lista({ clienteId, desde, hasta }) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.SmallInt, value: clienteId },
        FechaInicio: { type: sql.VarChar(10), value: desde },
        FechaTermino: { type: sql.VarChar(10), value: hasta },
      });
      return rows.map((value) => parseRow(PROC, row, value));
    },
  };
}
