import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * spu_SEL_ControlesEntregas (checked with npm run db:describe): groups Maestro by product, month
 * and year of FechaEntrega and delivery number of the client.
 *   @TipoSolicitudID varchar(1) ('' = every product), @Mes smallint (-1 = all), @Ano int (-1 = all),
 *   @Correlativo int, @CorrelativoFin int (-1 = no range), @ClienteID numeric
 *   → MaestroID (always 0), TipoSolicitudID, Mes, Ano, CorrelativoEntrega, Cliente
 */
const PROC = 'spu_SEL_ControlesEntregas';

export interface FiltroEntregas {
  clienteId: number;
  producto: string;
  mes: number | undefined;
  ano: number | undefined;
  desde: number | undefined;
  hasta: number | undefined;
}

export interface EntregaRow {
  producto: string;
  mes: number | null;
  ano: number | null;
  correlativo: number;
}

export interface ControlEntregasRepository {
  lista(filtro: FiltroEntregas): Promise<EntregaRow[]>;
}

const row = z.object({
  TipoSolicitudID: z.string().nullable(),
  Mes: z.number().int().nullable(),
  Ano: z.number().int().nullable(),
  CorrelativoEntrega: z.number().int(),
});

export function createControlEntregasRepository(db: ProcExecutor): ControlEntregasRepository {
  return {
    async lista({ clienteId, producto, mes, ano, desde, hasta }) {
      const { rows } = await execProc(db, PROC, {
        TipoSolicitudID: { type: sql.VarChar(1), value: producto },
        Mes: { type: sql.SmallInt, value: mes ?? -1 },
        Ano: { type: sql.Int, value: ano ?? -1 },
        // Same as the ASP: "from" alone is a single number; "to" alone is everything up to it.
        Correlativo: { type: sql.Int, value: desde ?? -1 },
        CorrelativoFin: { type: sql.Int, value: hasta ?? desde ?? -1 },
        ClienteID: { type: sql.Numeric(18, 0), value: clienteId },
      });
      return rows.map((value) => {
        const parsed = parseRow(PROC, row, value);
        return {
          producto: parsed.TipoSolicitudID ?? '',
          mes: parsed.Mes,
          ano: parsed.Ano,
          correlativo: parsed.CorrelativoEntrega,
        };
      });
    },
  };
}
