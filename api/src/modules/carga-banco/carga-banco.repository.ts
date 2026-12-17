import sql from 'mssql';
import { execProc, type ProcExecutor, type ProcInputs, type SqlType } from '../../db/exec-proc.js';
import type { Historico } from './cargas.js';
import { numeric, smallint, vc } from './valores.js';

const PROC = { historico: 'sp_HistoricoCarga', tipoVehiculo: 'sp_TipoVehiculo' } as const;

export interface CargaBancoRepository {
  /** Runs the load procedure of one row and returns its @Status. */
  cargar(
    proc: string,
    entradas: ProcInputs,
    status: { nombre: string; tipo: SqlType },
  ): Promise<number | null>;
  historico(clienteId: number, h: Historico): Promise<void>;
  tipoVehiculo(nombre: string): Promise<number | null>;
}

const comoNumero = (valor: unknown) =>
  valor === null || valor === undefined ? null : Number(valor);

export function createCargaBancoRepository(db: ProcExecutor): CargaBancoRepository {
  return {
    async cargar(proc, entradas, status) {
      const { output } = await execProc<never, Record<string, unknown>>(db, proc, entradas, {
        [status.nombre]: status.tipo,
      });
      return comoNumero(output[status.nombre]);
    },

    async historico(clienteId, h) {
      await execProc(
        db,
        PROC.historico,
        {
          ClienteID: smallint(clienteId),
          TipoSolicitudID: vc(1, h.tipo),
          PPU: vc(8, h.ppu === null || h.ppu.trim() === '' ? null : h.ppu),
          NroOperacion: vc(
            15,
            h.nroOperacion === null || h.nroOperacion.trim() === '' ? null : h.nroOperacion,
          ),
          NroFactura: numeric(h.nroFactura),
        },
        { status: sql.SmallInt },
      );
    },

    async tipoVehiculo(nombre) {
      const { output } = await execProc<never, { Status: unknown }>(
        db,
        PROC.tipoVehiculo,
        { TipoVehiculo: vc(128, nombre) },
        { Status: sql.Numeric(18, 0) },
      );
      return comoNumero(output.Status);
    },
  };
}
