import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  lista: 'spListaHorariosUsuarios_v2',
  guardar: 'spUpdateHorarios',
} as const;

// spListaHorariosUsuarios_v2 (db/scripts/035): enabled users with their access schedule.
const row = z.object({
  UserID: z.coerce.number().int(),
  UserName: z.string().nullable(),
  Nombre: z.string().nullable(),
  HoraInicio: z.string().nullable(),
  HoraFin: z.string().nullable(),
  DiasSemana: z.string().nullable(),
});

export type HorarioRow = z.infer<typeof row>;

export interface GuardarHorarioRow {
  horaInicio: string;
  horaFin: string;
  /** DiasSemana: '1' or '0' per day, Monday first. */
  dias: string;
}

export interface HorariosRepository {
  lista(): Promise<HorarioRow[]>;
  guardar(usuarioId: number, horario: GuardarHorarioRow): Promise<void>;
}

export function createHorariosRepository(db: ProcExecutor): HorariosRepository {
  return {
    async lista() {
      const { rows } = await execProc(db, PROC.lista);
      return rows.map((value) => parseRow(PROC.lista, row, value));
    },

    async guardar(usuarioId, horario) {
      // @Status is a required OUTPUT the procedure never assigns: it is sent and ignored.
      await execProc(
        db,
        PROC.guardar,
        {
          UsuarioID: { type: sql.Numeric(18, 0), value: usuarioId },
          HoraInicio: { type: sql.VarChar(10), value: horario.horaInicio },
          HoraFin: { type: sql.VarChar(10), value: horario.horaFin },
          Dias: { type: sql.VarChar(7), value: horario.dias },
        },
        { Status: sql.SmallInt },
      );
    },
  };
}
