import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * Stored procedures of a "document per period" table (Liquidaciones, FacturasEmitidas). Same shape
 * (checked with npm run db:describe):
 *   lista(@TipoSolicitudID varchar(1) '' = all, @Mes smallint -1 = all, @Ano int -1 = all,
 *     @Correlativo varchar(10) '' = all, [@NroFactura varchar(20) '' = all], @ClienteID numeric)
 *     → <id>, TipoSolicitudID, Mes, Ano, [NroFactura], Correlativos, PDF
 *   guardar(@<id> numeric -1 = new, @TipoSolicitudID, @Mes, @Ano, [@NroFactura], @Correlativos
 *     varchar(128), @PDF varchar(255), @ClienteID, @Status OUTPUT = id inserted or updated)
 *   eliminar(@<idEliminar> numeric, @Status OUTPUT) — Status is never set.
 */
export interface ProcsDocumentoPeriodo {
  lista: string;
  guardar: string;
  eliminar: string;
  /** Id column and id parameter of lista/guardar, e.g. LiquidacionID. */
  id: string;
  /** Id parameter of eliminar (FacturaEmitidaID differs from the column FacturasEmitidasID). */
  idEliminar: string;
  /** The table has NroFactura (filter, column and field). */
  conFactura: boolean;
}

export interface FiltroDocumentosPeriodo {
  clienteId: number;
  producto: string;
  mes: number | undefined;
  ano: number | undefined;
  correlativo: string;
  nroFactura: string;
}

export interface DocumentoPeriodoRow {
  id: number;
  producto: string;
  mes: number;
  ano: number | null;
  correlativos: string;
  nroFactura: string;
  pdf: string | null;
}

export interface GuardarDocumentoPeriodo {
  /** null for a new record. */
  id: number | null;
  clienteId: number;
  producto: string;
  mes: number;
  ano: number;
  correlativos: string;
  nroFactura: string;
  pdf: string;
}

export interface DocumentosPeriodoRepository {
  lista(filtro: FiltroDocumentosPeriodo): Promise<DocumentoPeriodoRow[]>;
  /** Inserts or updates; returns the id. */
  guardar(datos: GuardarDocumentoPeriodo): Promise<number>;
  eliminar(id: number): Promise<void>;
}

const ID = sql.Numeric(18, 0);
const statusOutput = z.object({ Status: z.coerce.number().int().positive() });

export function createDocumentosPeriodoRepository(
  db: ProcExecutor,
  procs: ProcsDocumentoPeriodo,
): DocumentosPeriodoRepository {
  // The id column has a different name in each table: it is read as `id`.
  const row = z.preprocess(
    (value) =>
      value && typeof value === 'object'
        ? { ...value, id: (value as Record<string, unknown>)[procs.id] }
        : value,
    z.object({
      id: z.coerce.number().int(),
      TipoSolicitudID: z.string(),
      Mes: z.number().int(),
      Ano: z.number().int().nullable(),
      Correlativos: z.string().nullable(),
      NroFactura: z.string().nullish(),
      PDF: z.string().nullable(),
    }),
  );

  const factura = (valor: string) =>
    procs.conFactura ? { NroFactura: { type: sql.VarChar(20), value: valor } } : {};

  return {
    async lista({ clienteId, producto, mes, ano, correlativo, nroFactura }) {
      const { rows } = await execProc(db, procs.lista, {
        TipoSolicitudID: { type: sql.VarChar(1), value: producto },
        Mes: { type: sql.SmallInt, value: mes ?? -1 },
        Ano: { type: sql.Int, value: ano ?? -1 },
        Correlativo: { type: sql.VarChar(10), value: correlativo },
        ...factura(nroFactura),
        ClienteID: { type: ID, value: clienteId },
      });
      return rows.map((value) => {
        const parsed = parseRow(procs.lista, row, value);
        return {
          id: parsed.id,
          producto: parsed.TipoSolicitudID,
          mes: parsed.Mes,
          ano: parsed.Ano,
          correlativos: parsed.Correlativos ?? '',
          nroFactura: parsed.NroFactura ?? '',
          pdf: parsed.PDF,
        };
      });
    },

    async guardar(datos) {
      const { output } = await execProc(
        db,
        procs.guardar,
        {
          [procs.id]: { type: ID, value: datos.id ?? -1 },
          TipoSolicitudID: { type: sql.VarChar(1), value: datos.producto },
          Mes: { type: sql.SmallInt, value: datos.mes },
          Ano: { type: sql.Int, value: datos.ano },
          ...factura(datos.nroFactura),
          Correlativos: { type: sql.VarChar(128), value: datos.correlativos },
          PDF: { type: sql.VarChar(255), value: datos.pdf },
          ClienteID: { type: ID, value: datos.clienteId },
        },
        { Status: ID },
      );
      return parseRow(procs.guardar, statusOutput, output).Status;
    },

    async eliminar(id) {
      await execProc(
        db,
        procs.eliminar,
        { [procs.idEliminar]: { type: ID, value: id } },
        { Status: ID },
      );
    },
  };
}
