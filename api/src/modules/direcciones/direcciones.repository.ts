import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * spTraeDireccionPorRut (checked with npm run db:describe): addresses of the person of each
 * procedure (client in P, buyer in T, holder in M and A) of every client, newest first.
 *   @rut varchar(15) ('' = any), @NroOperacion varchar(20) ('' = any)
 * It does not filter by client: the user decided to keep it that way (MIGRACION.md, lote 3).
 */
const PROC = 'spTraeDireccionPorRut';

const texto = z.string().nullable();

const row = z.object({
  TipoSolicitudID: texto,
  RUT: texto,
  RAZONSOCIAL: texto,
  DIRECCION: texto,
  NUMERO: texto,
  COMPLEMENTO: texto,
  COMUNA: texto,
  CIUDAD: texto,
  NROOPERACION: texto,
  CONTACTO: texto,
  TELEFONOCONTACTO: texto,
  EMAILCONTACTO: texto,
});

export type DireccionRow = z.infer<typeof row>;

export interface DireccionesRepository {
  buscar(filtro: { rut: string; nroOperacion: string }): Promise<DireccionRow[]>;
}

export function createDireccionesRepository(db: ProcExecutor): DireccionesRepository {
  return {
    async buscar({ rut, nroOperacion }) {
      const { rows } = await execProc(db, PROC, {
        rut: { type: sql.VarChar(15), value: rut },
        NroOperacion: { type: sql.VarChar(20), value: nroOperacion },
      });
      return rows.map((value) => parseRow(PROC, row, value));
    },
  };
}
