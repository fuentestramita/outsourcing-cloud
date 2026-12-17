import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import { PRODUCTOS_ENTREGA, tipoCorrelativo, type ProductoEntrega } from './entregas.config.js';

// db/scripts/047 (spGetUltimoCorrelativo_v2: 039).
const PROC = {
  listado: 'spListadoEntrega_v2',
  marcar: 'spMarcaEntrega_v2',
  ultimo: 'spGetUltimoCorrelativo_v2',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const entero = z.coerce.number().int().nullable();
const monto = z.coerce.number().nullable();

const fila = z.object({
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  NroPlacas: entero,
  NroOperacion: texto,
  NroFactura: entero,
  NroSolicitud: entero,
  FechaRecepcion: texto,
  Observacion: texto,
  TieneTAG: z.boolean().nullable(),
  SolicitudBanco: z.boolean().nullable(),
  ValorInscripcion: monto,
  ValorTramita: monto,
  ValorNotaria: monto,
  ValorTransferencia: monto,
  ValorCAV: monto,
  ValorAlzamientoTransferencia: monto,
  ValorDespachoCorreo: monto,
  ValorTAG: monto,
  FechaEntrega: texto,
  ObservacionEntrega: texto,
});

const ultimo = z.object({ UltimoCorrelativo: z.coerce.number().int() });

export type EntregaFila = z.infer<typeof fila>;

/** @Status of spMarcaEntrega_v2. */
export type ResultadoMarcar = 'marcado' | 'correlativoInvalido' | 'noPendientes';

export interface EntregasRepository {
  /** Without a delivery: the pending rows; with it, the rows of that delivery. */
  listado(
    clienteId: number,
    producto: ProductoEntrega,
    entrega?: { correlativo: number; ano: number },
  ): Promise<EntregaFila[]>;
  ultimoCorrelativo(clienteId: number, producto: ProductoEntrega): Promise<number>;
  marcar(
    clienteId: number,
    producto: ProductoEntrega,
    datos: { ids: readonly number[]; correlativo: number; observaciones: string },
  ): Promise<ResultadoMarcar>;
}

const codigo = (producto: ProductoEntrega) => ({
  type: sql.Char(1),
  value: PRODUCTOS_ENTREGA[producto].codigo,
});

export function createEntregasRepository(db: ProcExecutor): EntregasRepository {
  return {
    async listado(clienteId, producto, entrega) {
      const { rows } = await execProc(db, PROC.listado, {
        ClienteID: { type: ID, value: clienteId },
        Producto: codigo(producto),
        Correlativo: { type: sql.Int, value: entrega?.correlativo ?? null },
        Ano: { type: sql.Int, value: entrega?.ano ?? null },
      });
      return rows.map((value) => parseRow(PROC.listado, fila, value));
    },

    async ultimoCorrelativo(clienteId, producto) {
      const { rows } = await execProc(db, PROC.ultimo, {
        TipoDocumentoID: { type: sql.VarChar(1), value: tipoCorrelativo(producto) },
        ClienteID: { type: ID, value: clienteId },
      });
      const [primera] = rows.map((value) => parseRow(PROC.ultimo, ultimo, value));
      return primera?.UltimoCorrelativo ?? 0;
    },

    async marcar(clienteId, producto, { ids, correlativo, observaciones }) {
      const { output } = await execProc<unknown, { Status: number | null }>(
        db,
        PROC.marcar,
        {
          ClienteID: { type: ID, value: clienteId },
          Producto: codigo(producto),
          MaestroIDs: { type: sql.VarChar(sql.MAX), value: ids.join(',') },
          Correlativo: { type: sql.Int, value: correlativo },
          Observaciones: { type: sql.VarChar(800), value: observaciones },
        },
        { Status: sql.Int },
      );
      if (output.Status === 0) return 'marcado';
      if (output.Status === 1) return 'correlativoInvalido';
      if (output.Status === 2) return 'noPendientes';
      throw new Error(`${PROC.marcar}: unexpected @Status ${String(output.Status)}`);
    },
  };
}
