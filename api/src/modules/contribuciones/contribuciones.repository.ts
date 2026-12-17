import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import {
  CAMPOS,
  TIPOS_CARGA,
  type ColumnaCampo,
  type TipoCarga,
} from './contribuciones.schemas.js';

const PROC = {
  lista: 'spListaContribuciones_v2',
  guardar: 'spActualizaContribucion',
} as const;

const texto = z.string().nullable();
const numero = z.coerce.number().nullable();

const columnasCampos = Object.fromEntries(CAMPOS.map((c) => [c.columna, texto])) as Record<
  ColumnaCampo,
  typeof texto
>;

// spListaContribuciones_v2 (db/scripts/036): one page of a year and load type, plus Total.
const row = z.object({
  ID: z.coerce.number().int(),
  Rol: texto,
  SubRol: texto,
  Comuna: texto,
  Region: numero,
  ComunaTeso: numero,
  Cuota: numero,
  Revisado: texto,
  ...columnasCampos,
  Total: z.coerce.number().int(),
});

export type ContribucionRow = z.infer<typeof row>;

export interface FiltroContribuciones {
  ano: number;
  tipo: TipoCarga;
  page: number;
  pageSize: number;
}

/** Values to store, by column; null clears the column. */
export type ValoresContribucion = Record<ColumnaCampo, string | null>;

export interface ContribucionesRepository {
  lista(filtro: FiltroContribuciones): Promise<{ rows: ContribucionRow[]; total: number }>;
  guardar(id: number, valores: ValoresContribucion): Promise<void>;
}

export function createContribucionesRepository(db: ProcExecutor): ContribucionesRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC.lista, {
        Ano: { type: sql.Int, value: f.ano },
        TipoCarga: { type: sql.VarChar(1), value: TIPOS_CARGA[f.tipo] },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC.lista, row, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },

    async guardar(id, valores) {
      const inputs = Object.fromEntries(
        CAMPOS.map((c) => [c.columna, { type: sql.VarChar(50), value: valores[c.columna] }]),
      );
      // @Status is a required OUTPUT the procedure never assigns: it is sent and ignored.
      await execProc(
        db,
        PROC.guardar,
        { ID: { type: sql.Numeric(18, 0), value: id }, ...inputs },
        { Status: sql.SmallInt },
      );
    },
  };
}
