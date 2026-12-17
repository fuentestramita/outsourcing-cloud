import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = 'spListaDiasDigitacion_v2';

export interface FiltroDigitacion {
  /** dd/mm/aaaa; the procedure converts them with style 103. */
  fechaInicio: string;
  fechaFin: string;
  page: number;
  pageSize: number;
}

const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

// spListaDiasDigitacion_v2 (db/scripts/033): one page plus Total. One row per user, screen,
// machine and start time, ordered by user, date and time.
const row = z.object({
  Nombre: texto,
  Formulario: texto,
  Fecha: texto,
  Horas: numero,
  Minutos: numero,
  Hora: texto,
  HostName: texto,
  Total: z.coerce.number().int(),
});

export type DigitacionRow = z.infer<typeof row>;

export interface ReporteDigitacionRepository {
  lista(filtro: FiltroDigitacion): Promise<{ rows: DigitacionRow[]; total: number }>;
}

export function createReporteDigitacionRepository(db: ProcExecutor): ReporteDigitacionRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC, {
        FechaInicio: { type: sql.VarChar(10), value: f.fechaInicio },
        FechaFin: { type: sql.VarChar(10), value: f.fechaFin },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC, row, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },
  };
}
