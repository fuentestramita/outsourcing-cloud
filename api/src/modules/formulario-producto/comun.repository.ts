import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/** Procedures shared by the product forms. */
const PROC = {
  eliminar: 'spDeleteTransferencia',
  estados: 'spListaEstados',
  observaciones: 'spObervacionesLimbo',
  productosPpu: 'sp_ListaProductosPPU_v2',
  montos: 'spListadoMonto',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();

const filaEstado = z.object({ EstadoID: z.coerce.number().int(), Estado: texto });
const filaObservacion = z.object({
  ObservacionLimboID: z.coerce.number().int(),
  Observacion: texto,
});
const filaProducto = z.object({ Producto: texto });
const filaMonto = z.object({ Monto: texto });

/**
 * Kinds of ValoresCobro (spListadoMonto): T Tramita, N Notaría, M anotación, P 1ra Inscripción,
 * S Servicio TAG, D Despacho Correo, L Transferencia, C CAV.
 */
export type TipoMonto = 'T' | 'N' | 'M' | 'P' | 'S' | 'D' | 'L' | 'C';

export interface ComunRepository {
  /** Deletes the Maestro row of the client (spDeleteTransferencia, used by every form). */
  eliminar(clienteId: number, id: number): Promise<void>;
  estados(): Promise<{ id: number; nombre: string }[]>;
  observacionesLimbo(): Promise<{ id: number; texto: string }[]>;
  /** Products of any client with that PPU, for the notice of the ASP. */
  productosPpu(ppu: string): Promise<string[]>;
  /** Amounts as stored ("0,15", "4330"), in the order of the procedure. */
  montos(tipo: TipoMonto): Promise<string[]>;
}

export function createComunRepository(db: ProcExecutor): ComunRepository {
  return {
    async eliminar(clienteId, id) {
      await execProc(
        db,
        PROC.eliminar,
        { ClienteID: { type: ID, value: clienteId }, MaestroID: { type: ID, value: id } },
        { Status: ID },
      );
    },

    async estados() {
      const { rows } = await execProc(db, PROC.estados, {});
      return rows.map((value) => {
        const f = parseRow(PROC.estados, filaEstado, value);
        return { id: f.EstadoID, nombre: f.Estado ?? '' };
      });
    },

    async observacionesLimbo() {
      const { rows } = await execProc(db, PROC.observaciones, {});
      return rows.map((value) => {
        const f = parseRow(PROC.observaciones, filaObservacion, value);
        return { id: f.ObservacionLimboID, texto: f.Observacion ?? '' };
      });
    },

    async productosPpu(ppu) {
      const { rows } = await execProc(db, PROC.productosPpu, {
        PPU: { type: sql.VarChar(10), value: ppu },
      });
      return rows
        .map((value) => parseRow(PROC.productosPpu, filaProducto, value).Producto)
        .filter((p): p is string => p !== null);
    },

    async montos(tipo) {
      const { rows } = await execProc(db, PROC.montos, {
        TipoValor: { type: sql.VarChar(1), value: tipo },
      });
      return rows
        .map((value) => parseRow(PROC.montos, filaMonto, value).Monto?.trim() ?? '')
        .filter((m) => m !== '');
    },
  };
}
