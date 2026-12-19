import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { SessionUser } from './session.js';

/*
 * Parameters and columns checked against the database catalog (npm run db:describe).
 * spLogin(@Usuario varchar(50), @Clave varchar(20)) → UserID, password, UserName, Nombre, Perfil.
 */
const usuarioRow = {
  UserID: z.coerce.number().int(),
  UserName: z.string(),
  Nombre: z.string(),
  Perfil: z.coerce.number().int(),
};
const loginRow = z.object(usuarioRow);

/* spLogin_v2(@Usuario) (db/scripts/058) → the accounts with that user name; never the password. */
const cuentaRow = z.object({
  ...usuarioRow,
  ClaveHash: z.string().nullable(),
  IgnoraMayusculas: z.boolean().nullable(),
  EnHorario: z.boolean(),
});

const guardarOutput = z.object({ Status: z.coerce.number().int() });

/* spValidaHorario(@UsuarioID numeric) → one unnamed bit column: 1 inside the schedule, 0 outside. */
const horarioRow = z.object({
  '': z.union([z.boolean(), z.number()]).transform(Boolean),
});

export interface ClaveGuardada {
  hash: string;
  /** Inherited from Users: compared without case, as spLogin. */
  ignoraMayusculas: boolean;
}

export interface Cuenta {
  user: SessionUser;
  /** null = still only the plain text password of Users. */
  clave: ClaveGuardada | null;
  enHorario: boolean;
}

export interface AuthRepository {
  /** spLogin_v2: the accounts with that user name (there are repeated ones). */
  cuentas(userName: string): Promise<Cuenta[]>;
  /** spLogin: the accounts whose plain text password matches, within their schedule. */
  loginTextoPlano(userName: string, clave: string): Promise<SessionUser[]>;
  /** spGuardaClaveHash_v2. Returns false if `soloSiFalta` and the user already had a hash. */
  guardarHash(userId: number, clave: ClaveGuardada, soloSiFalta: boolean): Promise<boolean>;
  /** spInsertUserTrace: audit record of a successful login. */
  insertUserTrace(userId: number, host: string): Promise<void>;
  /** spValidaHorario: whether the user may work right now. */
  validaHorario(userId: number): Promise<boolean>;
}

const aUsuario = (row: z.output<typeof loginRow>): SessionUser => ({
  id: row.UserID,
  userName: row.UserName,
  nombre: row.Nombre,
  perfil: row.Perfil,
});

export function createAuthRepository(db: ProcExecutor): AuthRepository {
  return {
    async cuentas(userName) {
      const { rows } = await execProc<unknown>(db, 'spLogin_v2', {
        Usuario: { type: sql.VarChar(50), value: userName },
      });
      return rows.map((fila) => {
        const row = parseRow('spLogin_v2', cuentaRow, fila);
        return {
          user: aUsuario(row),
          clave:
            row.ClaveHash === null
              ? null
              : { hash: row.ClaveHash, ignoraMayusculas: row.IgnoraMayusculas === true },
          enHorario: row.EnHorario,
        };
      });
    },

    async loginTextoPlano(userName, clave) {
      const { rows } = await execProc(db, 'spLogin', {
        Usuario: { type: sql.VarChar(50), value: userName },
        Clave: { type: sql.VarChar(20), value: clave },
      });
      // The procedure also returns the password: it is never read or passed on.
      return rows.map((fila) => aUsuario(parseRow('spLogin', loginRow, fila)));
    },

    async guardarHash(userId, clave, soloSiFalta) {
      const { output } = await execProc(
        db,
        'spGuardaClaveHash_v2',
        {
          UserID: { type: sql.Numeric(18, 0), value: userId },
          ClaveHash: { type: sql.VarChar(255), value: clave.hash },
          IgnoraMayusculas: { type: sql.Bit, value: clave.ignoraMayusculas },
          SoloSiFalta: { type: sql.Bit, value: soloSiFalta },
        },
        { Status: sql.Int },
      );
      const { Status } = parseRow('spGuardaClaveHash_v2', guardarOutput, output);
      if (Status < 0) throw new Error(`spGuardaClaveHash_v2 returned Status ${String(Status)}`);
      return Status === 1;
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
