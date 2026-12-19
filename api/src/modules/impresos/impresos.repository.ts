import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  primeraInscripcion: 'spDatosSolicitudImprimir_v2',
  transferencia: 'spDatosImpresoTransferencia_v2',
  alzamiento: 'spDatosImpresoAlzamiento_v2',
  meraTenencia: 'spDatosImpresoMeraTenencia_v2',
  cliente: 'spGetDatosCliente',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const numero = z.coerce.number().nullable();

// spDatosSolicitudImprimir_v2 (db/scripts/049).
const filaPrimeraInscripcion = z.object({
  PPU: texto,
  TipoVehiculo: texto,
  Marca: texto,
  Modelo: texto,
  AnoFabricacion: numero,
  Color: texto,
  Carga: numero,
  UnidadCarga: texto,
  NroMotor: texto,
  NroChasis: texto,
  NroSerieVIN: texto,
  Combustible: texto,
  PesoBruto: numero,
  UnidadPeso: texto,
  PotenciaMotor: texto,
  UnidadPotencia: texto,
  Traccion: texto,
  Carroceria: texto,
  NroEjesDisponibles: texto,
  RutAdquirente: texto,
  NombreRazonSocialAdquirente: texto,
  DireccionAdquirente: texto,
  NumeroDireccionAdquirente: texto,
  ComplementoDireccionAdquirente: texto,
  ComunaAdquirente: texto,
  CiudadAdquirente: texto,
  TipoDocumento: texto,
  NaturalezaAdquisicion: texto,
  NroDocumento: numero,
  LugarDocumento: texto,
  FechaDocumento: texto,
  EmisorDocumento: texto,
  RutEmisorDocumento: texto,
  Acreedor: texto,
  PrecioVenta: numero,
  FechaHoy: z.string(),
});

// spDatosImpresoTransferencia_v2 (db/scripts/049).
const filaTransferencia = z.object({
  PPU: texto,
  TipoVehiculo: texto,
  Marca: texto,
  Modelo: texto,
  AnoFabricacion: numero,
  Color: texto,
  NroMotor: texto,
  NroChasis: texto,
  NroSerieVin: texto,
  TipoDocumento: texto,
  NroDocumento: numero,
  LugarDocumento: texto,
  FechaDocumento: texto,
  EmisorDocumento: texto,
  RutEmisorDocumento: texto,
  PrecioVenta: numero,
  AvaluoFiscal: numero,
  NotarioID: numero,
  RutPropietarioActual: texto,
  NombreRazonSocialPropietarioActual: texto,
  DireccionPropietarioActual: texto,
  NumeroDireccionPropietarioActual: texto,
  ComplementoDireccionPropietarioActual: texto,
  ComunaPropietarioActual: texto,
  RutAdquirente: texto,
  NombreRazonSocialAdquirente: texto,
  DireccionAdquirente: texto,
  NumeroDireccionAdquirente: texto,
  ComplementoDireccionAdquirente: texto,
  ComunaAdquirente: texto,
  CiudadAdquirente: texto,
  Comentario: texto,
  OficinaSolicitudMT: texto,
  NroSolicitudMT: numero,
  FechaSolicitudMT: texto,
  FechaHoy: z.string(),
});

// spDatosImpresoAlzamiento_v2 (db/scripts/050).
const filaAlzamiento = z.object({
  PPU: texto,
  Comentario: texto,
  OficinaSolicitudMT: texto,
  NroSolicitudMT: numero,
  FechaSolicitudMT: texto,
  TipoVehiculo: texto,
  Marca: texto,
  Modelo: texto,
  Color: texto,
  AnoFabricacion: numero,
  NroMotor: texto,
  NroChasis: texto,
  NroVin: texto,
});

// spDatosImpresoMeraTenencia_v2 (db/scripts/050).
const filaMeraTenencia = z.object({
  Oficina: texto,
  NroOperacion: texto,
  PPU: texto,
  NroMotor: texto,
  NroChasis: texto,
  NombreRazonSocialPropietarioActual: texto,
  RutPropietarioActual: texto,
  TituloMeraTenencia: texto,
  CalidadMeroTenedor: texto,
  NombreRazonSocialMeroTenedor: texto,
  RutMeroTenedor: texto,
  TipoDocumento: texto,
  NaturalezaDoc: texto,
  NroDocumento: numero,
  FechaDocumento: texto,
  LugarDocumento: texto,
  Notario: texto,
  Observaciones: texto,
});

const filaCliente = z.object({ RutCliente: texto, Cliente: texto });

export type DatosImpresoAlzamiento = z.output<typeof filaAlzamiento>;
export type DatosImpresoMeraTenencia = z.output<typeof filaMeraTenencia>;
export type DatosSolicitudPrimeraInscripcion = z.output<typeof filaPrimeraInscripcion>;
export type DatosImpresoTransferencia = z.output<typeof filaTransferencia>;

export interface ImpresosRepository {
  primeraInscripcion(
    clienteId: number,
    maestroId: number,
  ): Promise<DatosSolicitudPrimeraInscripcion | null>;
  /** Only a Transferencia ('T') or Transferencia a Banco ('B') record of the client. */
  transferencia(clienteId: number, maestroId: number): Promise<DatosImpresoTransferencia | null>;
  /** Only the Alzamiento record ('A') of the client, with the vehicle of its Transferencia. */
  alzamiento(clienteId: number, maestroId: number): Promise<DatosImpresoAlzamiento | null>;
  meraTenencia(clienteId: number, maestroId: number): Promise<DatosImpresoMeraTenencia | null>;
  /** Name and RUT of the active client (the ASP used Session("NombreCliente") and ("RutCliente")). */
  cliente(clienteId: number): Promise<{ nombre: string; rut: string }>;
}

export function createImpresosRepository(db: ProcExecutor): ImpresosRepository {
  async function leer<T>(
    proc: string,
    schema: z.ZodType<T>,
    clienteId: number,
    maestroId: number,
  ): Promise<T | null> {
    const { rows } = await execProc<unknown>(db, proc, {
      ClienteID: { type: ID, value: clienteId },
      MaestroID: { type: ID, value: maestroId },
    });
    const fila = rows[0];
    return fila === undefined ? null : parseRow(proc, schema, fila);
  }

  return {
    primeraInscripcion: (clienteId, maestroId) =>
      leer(PROC.primeraInscripcion, filaPrimeraInscripcion, clienteId, maestroId),
    transferencia: (clienteId, maestroId) =>
      leer(PROC.transferencia, filaTransferencia, clienteId, maestroId),
    alzamiento: (clienteId, maestroId) =>
      leer(PROC.alzamiento, filaAlzamiento, clienteId, maestroId),
    meraTenencia: (clienteId, maestroId) =>
      leer(PROC.meraTenencia, filaMeraTenencia, clienteId, maestroId),

    async cliente(clienteId) {
      const { rows } = await execProc<unknown>(db, PROC.cliente, {
        ClienteID: { type: ID, value: clienteId },
      });
      const c = rows[0] === undefined ? null : parseRow(PROC.cliente, filaCliente, rows[0]);
      return { nombre: (c?.Cliente ?? '').trim(), rut: (c?.RutCliente ?? '').trim() };
    },
  };
}
