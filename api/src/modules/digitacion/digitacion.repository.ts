import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';

const PROC = 'spDigitacion';
/** DigitacionID that does not exist: spDigitacion then inserts a new row. */
const NUEVO = -1;

export interface MarcaDigitacion {
  userId: number;
  formulario: string;
  host: string;
}

export interface DigitacionRepository {
  /** Inserts the row (start and end = now) and returns its DigitacionID. */
  iniciar(marca: MarcaDigitacion): Promise<number>;
  /** Sets the end time of an existing row. */
  terminar(digitacionId: number, marca: MarcaDigitacion): Promise<void>;
}

const status = z.coerce.number().int().positive();

export function createDigitacionRepository(db: ProcExecutor): DigitacionRepository {
  const marcar = async (digitacionId: number, m: MarcaDigitacion) => {
    const { output } = await execProc<never, { Status: unknown }>(
      db,
      PROC,
      {
        DigitacionID: { type: sql.Numeric(18, 0), value: digitacionId },
        UserID: { type: sql.SmallInt, value: m.userId },
        Formulario: { type: sql.VarChar(50), value: m.formulario },
        HostName: { type: sql.VarChar(255), value: m.host.slice(0, 255) },
      },
      { Status: sql.Numeric(18, 0) },
    );
    return status.parse(output.Status);
  };

  return {
    iniciar: (marca) => marcar(NUEVO, marca),
    async terminar(digitacionId, marca) {
      await marcar(digitacionId, marca);
    },
  };
}
