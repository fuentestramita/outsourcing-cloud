import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

// db/scripts/039.
const PROC = {
  pendientes: 'spListadoRegistroEnviar_v2',
  ultimo: 'spGetUltimoCorrelativo_v2',
  vistaPrevia: 'spListadoRegistro_v2',
  generar: 'spGeneraArchivoRegistro_v2',
  envio: 'spListadoRegistroCorrelativo_v2',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const numero = z.coerce.number().int().nullable();

const registro = z.object({
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  RutPropietarioActual: texto,
  TituloMeraTenenciaID: numero,
  CalidadMeraTenenciaID: numero,
  RutMeroTenedor: texto,
  RutSolicitante: texto,
  TelefonoSolicitante: texto,
  TipoDocumentoID: numero,
  NaturalezaDocumentoID: numero,
  NroDocumento: numero,
  FechaDocumento: texto,
  LugarDocumento: texto,
  AutorizanteDocumento: texto,
  Tribunal: texto,
  AnoCausa: numero,
});

const pendiente = registro.extend({ EnviadoRegistro: z.coerce.boolean() });
const enviado = registro.extend({ FechaEntrega: texto });
const ultimo = z.object({ UltimoCorrelativo: z.coerce.number().int() });

export type RegistroFila = z.infer<typeof registro>;
export type PendienteFila = z.infer<typeof pendiente>;
export type EnviadoFila = z.infer<typeof enviado>;

/** @Status of spGeneraArchivoRegistro_v2. */
export type ResultadoGenerar =
  | { estado: 'generado'; filas: RegistroFila[] }
  | { estado: 'correlativoInvalido' }
  | { estado: 'sinTramites' };

export interface ArchivoRegistroRepository {
  pendientes(clienteId: number): Promise<PendienteFila[]>;
  ultimoCorrelativo(clienteId: number): Promise<number>;
  vistaPrevia(clienteId: number, ids: readonly number[]): Promise<RegistroFila[]>;
  generar(
    clienteId: number,
    ids: readonly number[],
    correlativo: number,
  ): Promise<ResultadoGenerar>;
  envio(clienteId: number, correlativo: number, ano: number): Promise<EnviadoFila[]>;
}

const lista = (ids: readonly number[]) => ({ type: sql.VarChar(sql.MAX), value: ids.join(',') });

export function createArchivoRegistroRepository(db: ProcExecutor): ArchivoRegistroRepository {
  return {
    async pendientes(clienteId) {
      const { rows } = await execProc(db, PROC.pendientes, {
        ClienteID: { type: ID, value: clienteId },
      });
      return rows.map((value) => parseRow(PROC.pendientes, pendiente, value));
    },

    async ultimoCorrelativo(clienteId) {
      const { rows } = await execProc(db, PROC.ultimo, {
        TipoDocumentoID: { type: sql.VarChar(1), value: 'M' },
        ClienteID: { type: ID, value: clienteId },
      });
      const [fila] = rows.map((value) => parseRow(PROC.ultimo, ultimo, value));
      return fila?.UltimoCorrelativo ?? 0;
    },

    async vistaPrevia(clienteId, ids) {
      const { rows } = await execProc(db, PROC.vistaPrevia, {
        ClienteID: { type: ID, value: clienteId },
        MaestroIDs: lista(ids),
      });
      return rows.map((value) => parseRow(PROC.vistaPrevia, registro, value));
    },

    async generar(clienteId, ids, correlativo) {
      const { rows, output } = await execProc<unknown, { Status: number | null }>(
        db,
        PROC.generar,
        {
          ClienteID: { type: ID, value: clienteId },
          MaestroIDs: lista(ids),
          Correlativo: { type: sql.Int, value: correlativo },
        },
        { Status: sql.Int },
      );
      if (output.Status === 1) return { estado: 'correlativoInvalido' };
      if (output.Status === 2) return { estado: 'sinTramites' };
      if (output.Status !== 0)
        throw new Error(`${PROC.generar}: unexpected @Status ${output.Status}`);
      return {
        estado: 'generado',
        filas: rows.map((value) => parseRow(PROC.generar, registro, value)),
      };
    },

    async envio(clienteId, correlativo, ano) {
      const { rows } = await execProc(db, PROC.envio, {
        ClienteID: { type: ID, value: clienteId },
        Correlativo: { type: sql.Int, value: correlativo },
        Ano: { type: sql.Int, value: ano },
      });
      return rows.map((value) => parseRow(PROC.envio, enviado, value));
    },
  };
}
