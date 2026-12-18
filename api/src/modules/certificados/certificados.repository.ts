import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spDatosCertificado_v2',
  correlativo: 'spGetCorrelativo',
  cliente: 'spGetDatosCliente',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();

// spDatosCertificado_v2 (db/scripts/048).
const filaDatos = z.object({
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  NroOperacion: texto,
  NroFactura: z.coerce.number().nullable(),
  AnoFabricacion: z.coerce.number().nullable(),
  Color: texto,
  TipoVehiculo: texto,
  Marca: texto,
  Modelo: texto,
  VencimientoContrato: texto,
  RutCliente: texto,
  RazonSocialCliente: texto,
  DomicilioCliente: texto,
  NumDomicilioCliente: texto,
  ComplementoCliente: texto,
  ComunaCliente: texto,
});

export type DatosCertificado = z.output<typeof filaDatos>;

const filaCliente = z.object({ RutCliente: texto, Cliente: texto });

export interface CertificadosRepository {
  datos(clienteId: number, maestroId: number): Promise<DatosCertificado | null>;
  /** spGetCorrelativo: adds 1 to the 'P' correlativo of the client and year, as the ASP did. */
  sumarCorrelativo(clienteId: number, ano: number): Promise<void>;
  emisor(clienteId: number): Promise<{ nombre: string; rut: string } | null>;
}

export function createCertificadosRepository(db: ProcExecutor): CertificadosRepository {
  return {
    async datos(clienteId, maestroId) {
      const { rows } = await execProc<unknown>(db, PROC.datos, {
        ClienteID: { type: ID, value: clienteId },
        MaestroID: { type: ID, value: maestroId },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.datos, filaDatos, fila);
    },

    async sumarCorrelativo(clienteId, ano) {
      // @Status returns the new value, which the ASP did not show (only in an HTML comment).
      await execProc(
        db,
        PROC.correlativo,
        {
          Clienteid: { type: sql.SmallInt, value: clienteId },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'P' },
          Ano: { type: sql.Int, value: ano },
        },
        { Status: ID },
      );
    },

    async emisor(clienteId) {
      const { rows } = await execProc<unknown>(db, PROC.cliente, {
        ClienteID: { type: ID, value: clienteId },
      });
      const fila = rows[0];
      if (fila === undefined) return null;
      const c = parseRow(PROC.cliente, filaCliente, fila);
      return { nombre: (c.Cliente ?? '').trim(), rut: (c.RutCliente ?? '').trim() };
    },
  };
}
