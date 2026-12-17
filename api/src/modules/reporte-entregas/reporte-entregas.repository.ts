import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = 'spListaEntregas_v2';

export interface FiltroEntregas {
  clienteId: number;
  producto: string;
  /** -1 = all years. */
  ano: number;
  /** -1 = all. */
  nroEntrega: number;
  /** dd/mm/aaaa or ''. */
  fechaEntrega: string;
  fechaRecepcion: string;
  page: number;
  pageSize: number;
}

const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

// spListaEntregas_v2 (db/scripts/029): one page plus Total.
const row = z.object({
  MaestroID: z.coerce.number().int(),
  TipoSolicitudID: texto,
  PPU: texto,
  FechaRecepcionBanco: texto,
  NroFactura: z.union([z.number(), z.string()]).nullable(),
  NroOperacion: texto,
  FechaEntrega: texto,
  CorrelativoEntrega: numero,
  AnoCorrelativo: numero,
  Total: z.coerce.number().int(),
});

export type EntregaRow = z.infer<typeof row>;

export interface ReporteEntregasRepository {
  lista(filtro: FiltroEntregas): Promise<{ rows: EntregaRow[]; total: number }>;
}

export function createReporteEntregasRepository(db: ProcExecutor): ReporteEntregasRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.Numeric(18, 0), value: f.clienteId },
        TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
        AnoProceso: { type: sql.Int, value: f.ano },
        NroEntrega: { type: sql.Numeric(18, 0), value: f.nroEntrega },
        FechaEntrega: { type: sql.VarChar(10), value: f.fechaEntrega },
        FechaRecepcion: { type: sql.VarChar(10), value: f.fechaRecepcion },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC, row, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },
  };
}
