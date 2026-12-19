import sql from 'mssql';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { LISTAS, type Lista } from './listas.config.js';

const DUPLICADO = -100;

export interface ListasRepository {
  /** Adds the item. Returns its ID (the amount itself for amounts), or null if it already exists. */
  agregar(lista: Lista, valor: string, marcaId: number | null): Promise<string | null>;
}

export function createListasRepository(db: ProcExecutor): ListasRepository {
  return {
    async agregar(lista, valor, marcaId) {
      const { proc, tipo } = LISTAS[lista];
      const esMonto = tipo === 'entero' || tipo === 'decimal';
      const { output } = await execProc<never, { Status: string | number | null }>(
        db,
        proc,
        {
          ...(tipo === 'modelo' ? { Marcaid: { type: sql.Numeric(18, 0), value: marcaId } } : {}),
          [esMonto ? 'valorMonto' : 'valorNombre']: { type: sql.VarChar(512), value: valor },
        },
        { Status: esMonto ? sql.VarChar(15) : sql.Int },
      );
      const status = Number(String(output.Status ?? '').replace(',', '.'));
      if (status === DUPLICADO) return null;
      if (esMonto && status >= 0) return valor;
      if (!esMonto && status > 0) return String(status);
      throw new Error(`${proc} did not add the item (Status ${String(output.Status)})`);
    },
  };
}
