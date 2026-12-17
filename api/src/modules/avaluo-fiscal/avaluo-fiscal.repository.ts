import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * spListadoAvaluoFiscal (checked with npm run db:describe): accepted transfers (TipoSolicitudID
 * 'T', EstadoRNVMID 1) of the client with an Avalúo fiscal, unordered.
 *   @ClienteID numeric → PPU, NroOperacion, AvaluoFiscal, (unnamed: the rate, always 1.5),
 *   DerechoMunicipal
 */
const PROC = 'spListadoAvaluoFiscal';

const row = z.object({
  PPU: z.string().nullable(),
  NroOperacion: z.string().nullable(),
  AvaluoFiscal: z.number().nullable(),
  // mssql names an unnamed column ''.
  '': z.coerce.number().nullable(),
  DerechoMunicipal: z.number().nullable(),
});

export interface AvaluoRow {
  ppu: string;
  nroOperacion: string;
  avaluoFiscal: number | null;
  tasa: number | null;
  derechoMunicipal: number | null;
}

export interface AvaluoFiscalRepository {
  lista(clienteId: number): Promise<AvaluoRow[]>;
}

export function createAvaluoFiscalRepository(db: ProcExecutor): AvaluoFiscalRepository {
  return {
    async lista(clienteId) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.Numeric(18, 0), value: clienteId },
      });
      return rows.map((value) => {
        const fila = parseRow(PROC, row, value);
        return {
          ppu: fila.PPU?.trim() ?? '',
          nroOperacion: fila.NroOperacion?.trim() ?? '',
          avaluoFiscal: fila.AvaluoFiscal,
          tasa: fila[''],
          derechoMunicipal: fila.DerechoMunicipal,
        };
      });
    },
  };
}
