import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/**
 * Stored procedures of a "document per product" table (Propuestas, ContratosAnexos…). They all
 * have the same shape (checked with npm run db:describe):
 *   lista(@TipoSolicitudID varchar(1) — '' = every product, @ClienteID numeric)
 *     → <id>, TipoSolicitudID, Descripcion, PDF
 *   guardar(@<id> numeric — -1 = new, @TipoSolicitudID, @Descripcion varchar(128), @PDF varchar(255),
 *     @ClienteID numeric, @Status numeric OUTPUT = id inserted or updated)
 *   eliminar(@<id> numeric, @Status numeric OUTPUT) — Status is never set.
 */
export interface ProcsDocumentoProducto {
  lista: string;
  guardar: string;
  eliminar: string;
  /** Name of the id column and of the id parameter, e.g. PropuestaID. */
  id: string;
}

export interface DocumentoProductoRow {
  id: number;
  producto: string;
  descripcion: string;
  pdf: string | null;
}

export interface GuardarDocumentoProducto {
  /** null for a new document. */
  id: number | null;
  producto: string;
  descripcion: string;
  pdf: string;
  clienteId: number;
}

export interface DocumentosProductoRepository {
  lista(clienteId: number, producto: string): Promise<DocumentoProductoRow[]>;
  /** Inserts or updates; returns the id. */
  guardar(datos: GuardarDocumentoProducto): Promise<number>;
  eliminar(id: number): Promise<void>;
}

const ID = sql.Numeric(18, 0);
const statusOutput = z.object({ Status: z.coerce.number().int().positive() });

export function createDocumentosProductoRepository(
  db: ProcExecutor,
  procs: ProcsDocumentoProducto,
): DocumentosProductoRepository {
  // The id column has a different name in each table: it is read as `id`.
  const row = z.preprocess(
    (value) =>
      value && typeof value === 'object'
        ? { ...value, id: (value as Record<string, unknown>)[procs.id] }
        : value,
    z.object({
      id: z.coerce.number().int(),
      TipoSolicitudID: z.string(),
      Descripcion: z.string().nullable(),
      PDF: z.string().nullable(),
    }),
  );

  return {
    async lista(clienteId, producto) {
      const { rows } = await execProc(db, procs.lista, {
        TipoSolicitudID: { type: sql.VarChar(1), value: producto },
        ClienteID: { type: ID, value: clienteId },
      });
      return rows.map((value) => {
        const parsed = parseRow(procs.lista, row, value);
        return {
          id: parsed.id,
          producto: parsed.TipoSolicitudID,
          descripcion: parsed.Descripcion ?? '',
          pdf: parsed.PDF,
        };
      });
    },

    async guardar({ id, producto, descripcion, pdf, clienteId }) {
      const { output } = await execProc(
        db,
        procs.guardar,
        {
          [procs.id]: { type: ID, value: id ?? -1 },
          TipoSolicitudID: { type: sql.VarChar(1), value: producto },
          Descripcion: { type: sql.VarChar(128), value: descripcion },
          PDF: { type: sql.VarChar(255), value: pdf },
          ClienteID: { type: ID, value: clienteId },
        },
        { Status: ID },
      );
      return parseRow(procs.guardar, statusOutput, output).Status;
    },

    async eliminar(id) {
      await execProc(db, procs.eliminar, { [procs.id]: { type: ID, value: id } }, { Status: ID });
    },
  };
}
