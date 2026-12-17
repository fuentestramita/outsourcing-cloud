import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { SessionUser } from './session.js';

/*
 * Parameters and columns checked against the database catalog (npm run db:describe).
 * spLogin(@Usuario varchar(50), @Clave varchar(20)) → UserID, password, UserName, Nombre, Perfil.
 */
const loginRow = z.object({
  UserID: z.coerce.number().int(),
  UserName: z.string(),
  Nombre: z.string(),
  Perfil: z.coerce.number().int(),
});

/* spValidaHorario(@UsuarioID numeric) → one unnamed bit column: 1 inside the schedule, 0 outside. */
const horarioRow = z.object({
  '': z.union([z.boolean(), z.number()]).transform(Boolean),
});

export interface AuthRepository {
  /** spLogin: the user if user and password match and it is within their schedule. */
  login(userName: string, clave: string): Promise<SessionUser | null>;
  /** spInsertUserTrace: audit record of a successful login. */
  insertUserTrace(userId: number, host: string): Promise<void>;
  /** spValidaHorario: whether the user may work right now. */
  validaHorario(userId: number): Promise<boolean>;
}

export function createAuthRepository(db: ProcExecutor): AuthRepository {
  return {
    async login(userName, clave) {
      const { rows } = await execProc(db, 'spLogin', {
        Usuario: { type: sql.VarChar(50), value: userName },
        Clave: { type: sql.VarChar(20), value: clave },
      });
      if (rows.length === 0) return null;
      // The procedure also returns the password: it is never read or passed on.
      const row = parseRow('spLogin', loginRow, rows[0]);
      return { id: row.UserID, userName: row.UserName, nombre: row.Nombre, perfil: row.Perfil };
    },

    async insertUserTrace(userId, host) {
      await execProc(db, 'spInsertUserTrace', {
        UserID: { type: sql.Numeric(18, 0), value: userId },
        Host: { type: sql.VarChar(255), value: host.slice(0, 255) },
      });
    },

    async validaHorario(userId) {
      const { rows } = await execProc(db, 'spValidaHorario', {
        UsuarioID: { type: sql.Numeric(18, 0), value: userId },
      });
      return parseRow('spValidaHorario', horarioRow, rows[0])[''];
    },
  };
}
