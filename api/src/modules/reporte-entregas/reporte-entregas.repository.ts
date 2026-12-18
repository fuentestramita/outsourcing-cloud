import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { ProductoEntrega } from './reporte-entregas.schemas.js';

const PROC = 'spListaEntregas_v2';

// The SP each ASP page reads for "Generar Word" and "Imprimir" (EXECUTE: db/scripts/052).
const PROC_HOJA: Readonly<Record<ProductoEntrega, string>> = {
  P: 'spGetListadoEntregaWord',
  T: 'spGetListadoEntregaTRWord',
  R: 'spGetListadoEntregaRIWord',
};

export interface FiltroEntregas {
  clienteId: number;
  producto: string;
  /** -1 = all years. */
  ano: number;
  /** -1 = all. */
  nroEntrega: number;
  /** dd/mm/aaaa or ''. */
  fechaEntrega: string;
  fechaRecepcion: string;
  page: number;
  pageSize: number;
}

const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

// spListaEntregas_v2 (db/scripts/029): one page plus Total.
const row = z.object({
  MaestroID: z.coerce.number().int(),
  TipoSolicitudID: texto,
  PPU: texto,
  FechaRecepcionBanco: texto,
  NroFactura: z.union([z.number(), z.string()]).nullable(),
  NroOperacion: texto,
  FechaEntrega: texto,
  CorrelativoEntrega: numero,
  AnoCorrelativo: numero,
  Total: z.coerce.number().int(),
});

export type EntregaRow = z.infer<typeof row>;

// Amounts come only in the products whose sheet shows them.
const monto = z.coerce.number().nullable().default(null);

const hojaRow = z.object({
  PPU: texto,
  NroPlacas: numero,
  NroOperacion: texto,
  NroFactura: numero,
  NroSolicitud: numero,
  Fecha: texto,
  Observacion: texto,
  ObservacionEntrega: texto,
  SolicitudBanco: z.boolean().nullable().default(null),
  ValorInscripcion: monto,
  ValorNotaria: monto,
  ValorTramita: monto,
  ValorTag: monto,
  ValordespachoCorreo: monto,
  ValorTransferencia: monto,
  ValorAlzamientoTransferencia: monto,
  ValorCAV: monto,
});

export type HojaRow = z.infer<typeof hojaRow>;

export interface ReporteEntregasRepository {
  lista(filtro: FiltroEntregas): Promise<{ rows: EntregaRow[]; total: number }>;
  /** Rows of one delivery of the client, for its sheet. */
  hoja(
    clienteId: number,
    producto: ProductoEntrega,
    nroEntrega: number,
    ano: number,
  ): Promise<HojaRow[]>;
}

export function createReporteEntregasRepository(db: ProcExecutor): ReporteEntregasRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC, {
        ClienteID: { type: sql.Numeric(18, 0), value: f.clienteId },
        TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
        AnoProceso: { type: sql.Int, value: f.ano },
        NroEntrega: { type: sql.Numeric(18, 0), value: f.nroEntrega },
        FechaEntrega: { type: sql.VarChar(10), value: f.fechaEntrega },
        FechaRecepcion: { type: sql.VarChar(10), value: f.fechaRecepcion },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC, row, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },

    async hoja(clienteId, producto, nroEntrega, ano) {
      const proc = PROC_HOJA[producto];
      const { rows } = await execProc(db, proc, {
        ClienteId: { type: sql.Numeric(18, 0), value: clienteId },
        NroEntrega: { type: sql.Int, value: nroEntrega },
        Ano: { type: sql.Int, value: ano },
      });
      return rows.map((value) => parseRow(proc, hojaRow, value));
    },
  };
}
