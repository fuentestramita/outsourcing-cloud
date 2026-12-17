import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = 'spListaHistoricoCarga_v2';

export interface FiltroHistorico {
  clienteId: number;
  producto: string;
  ano: number;
  ppu: string;
  nroOperacion: string;
  /** Digits only; -1 = all (the procedure takes numeric(18,0)). */
  nroFactura: string;
  correlativo: number;
  /** dd/mm/aaaa or ''. */
  desde: string;
  hasta: string;
  page: number;
  pageSize: number;
}

const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

// spListaHistoricoCarga_v2 (db/scripts/007): one page plus Total, the rows that match.
const row = z.object({
  HistoricoCargaID: z.coerce.number().int(),
  TipoSolicitudID: texto,
  TipoSolicitud: texto,
  PPUCarga: texto,
  FechaCarga: texto,
  NroOperacion: texto,
  NroFactura: z.union([z.number(), z.string()]).nullable(),
  CorrelativoCarga: numero,
  PPUEntrega: texto,
  CorrelativoEntrega: numero,
  AnoCorrelativo: numero,
  FechaEntrega: texto,
  Total: z.coerce.number().int(),
});

export type HistoricoRow = z.infer<typeof row>;

export interface PaginaHistoricoRows {
  rows: HistoricoRow[];
  total: number;
}

export interface HistoricoCargaRepository {
  lista(filtro: FiltroHistorico): Promise<PaginaHistoricoRows>;
}

export function createHistoricoCargaRepository(db: ProcExecutor): HistoricoCargaRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.SmallInt, value: f.clienteId },
        TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
        AnoProceso: { type: sql.Int, value: f.ano },
        PPU: { type: sql.VarChar(10), value: f.ppu },
        NroOperacion: { type: sql.VarChar(15), value: f.nroOperacion },
        NroFactura: { type: sql.Numeric(18, 0), value: f.nroFactura },
        FechaCarga: { type: sql.VarChar(10), value: f.desde },
        FechaCargaFin: { type: sql.VarChar(10), value: f.hasta },
        CorrelativoCarga: { type: sql.Int, value: f.correlativo },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC, row, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },
  };
}
