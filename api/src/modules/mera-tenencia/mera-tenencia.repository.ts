import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spTraeDatosMeraTenencia_v2',
  guardar: 'spInsertMeraTenencia',
  contrato: 'spTraeListaPPUContrato',
  primera: 'spGetDatosPrimeraInscripcion',
  nombreRut: 'spTraeUltimaDireccionCliente_v2',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

// spTraeDatosMeraTenencia_v2 (db/scripts/044 and 053).
const filaDatos = z.object({
  DesdePrimera: z.boolean(),
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  PPUDV: texto,
  NroDocumento: numero,
  RutPropietarioActual: texto,
  NombreRazonSocialPropietarioActual: texto,
  TituloMeraTenenciaID: numero,
  CalidadMeraTenenciaID: numero,
  RutMeroTenedor: texto,
  NombreRazonSocialMeroTenedor: texto,
  RutSolicitante: texto,
  TelefonoSolicitante: texto,
  TipoDocumentoID: numero,
  NaturalezaDocumentoID: numero,
  FechaDocumento: texto,
  LugarDocumentoID: numero,
  AutorizanteDocumentoID: numero,
  Tribunal: texto,
  AnoCausa: numero,
  FechaIngresoRNVM: texto,
  Folio: numero,
  EstadoRNVMID: numero,
  FechaRecepcionBanco: texto,
  Comentario: texto,
  URLPdf: texto,
  FechaAnotacion: texto,
  NroOperacion: texto,
  Origen: texto,
  EnviadoRegistro: bit,
  CorrelativoEntrega: numero,
  FechaDigitado: texto,
  EnviarRegistro: bit,
  ReenviarLimbo: bit,
  ObservacionesLimbo: texto,
  EstadoPrimera: texto,
  ValorNotaria: numero,
  ValorTramita: numero,
  ValorAnotacion: numero,
  NroSolicitudRNVM: numero,
  FechaSolicitudRNVM: texto,
  chkRut: bit,
  chkEC: bit,
  NroBienes: numero,
  AnoFiltro: numero,
});

export type MeraTenenciaRow = z.infer<typeof filaDatos>;

const filaContrato = z.object({
  nroOperacion: texto,
  PPU: texto,
  EstadoPI: texto,
  Existe: z.coerce.number().int(),
  EstadoMT: texto,
  MaestroID: z.coerce.number().int(),
  RutMeroTenedor: texto,
  NombrerazonSocialMerotenedor: texto,
  FechaRecepcionBanco: texto,
  Origen: texto,
  PPUDV: texto,
  NroBienes: numero,
});

export type ContratoRow = z.infer<typeof filaContrato>;

const filaPrimera = z.object({ RutCliente: texto, RazonSocialCliente: texto, Estado: texto });
export type PrimeraRow = z.infer<typeof filaPrimera>;

const filaNombre = z.object({ RAZONSOCIAL: texto });

/** What spInsertMeraTenencia stores; empty values go as null (chkEmpty of the ASP). */
export interface GuardarMeraTenencia {
  /** -1 = new (the SP looks the PPU + operation up first); -9 = fill an empty row of the contract. */
  id: number;
  clienteId: number;
  ppu: string;
  nroDocumento: number | null;
  rutPropietario: string | null;
  razonSocialPropietario: string | null;
  direccion: string | null;
  numeroDireccion: string | null;
  complemento: string | null;
  comuna: string | null;
  ciudad: string | null;
  tituloMeraTenenciaId: number;
  calidadMeroTenedorId: number;
  rutMeroTenedor: string | null;
  razonSocialMeroTenedor: string | null;
  rutSolicitante: string | null;
  telefonoSolicitante: string | null;
  tipoDocumentoId: number;
  naturalezaDocumentoId: number;
  fechaDocumento: string | null;
  lugarDocumentoId: string | null;
  notarioId: number;
  tribunal: string | null;
  anoCausa: number | null;
  fechaIngresoRnvm: string | null;
  folio: number | null;
  estadoId: number;
  fechaRecepcionBanco: string | null;
  observaciones: string | null;
  pdf: string;
  fechaAnotacion: string | null;
  nroOperacion: string | null;
  origen: string | null;
  anulaEnvioRegistro: boolean;
  enviarRegistro: boolean;
  correlativo: number | null;
  reenviarLimbo: boolean | null;
  observacionesLimbo: string | null;
  valorNotaria: number | null;
  valorTramita: number | null;
  valorAnotacion: number | null;
  ppuDv: string | null;
  nroSolicitud: number | null;
  fechaSolicitud: string | null;
  chkRut: boolean;
  chkEc: boolean;
  nroBienes: number | null;
  anoFiltro: number;
}

export interface MeraTenenciaRepository {
  /** The Mera Tenencia of the client with that PPU or, without one, its Primera Inscripción. */
  datos(clienteId: number, ppu: string): Promise<MeraTenenciaRow | null>;
  /** That Mera Tenencia, only if it belongs to the client. */
  datosPorId(clienteId: number, id: number): Promise<MeraTenenciaRow | null>;
  /** First Mera Tenencia (with PPU) of the contract: it fills the form of the search by contract. */
  datosContrato(clienteId: number, nroOperacion: string): Promise<MeraTenenciaRow | null>;
  /** Plates of the contract: its Mera Tenencias and the Primeras Inscripciones without one. */
  contrato(clienteId: number, nroOperacion: string): Promise<ContratoRow[]>;
  /** Client data and Estado of the Primera Inscripción of the plate. */
  primera(clienteId: number, ppu: string): Promise<PrimeraRow | null>;
  /** Name of the last person with that RUT (the "?" next to R.U.T. Mero Tenendor). */
  nombrePorRut(rut: string): Promise<string | null>;
  /** Returns the ID of the saved Mera Tenencia. */
  guardar(datos: GuardarMeraTenencia): Promise<number>;
}

const statusId = z.object({ Status: z.coerce.number().int().positive() });

export function createMeraTenenciaRepository(db: ProcExecutor): MeraTenenciaRepository {
  const leerDatos = async (
    clienteId: number,
    busca: { ppu: string } | { nroOperacion: string } | { id: number },
  ) => {
    const { rows } = await execProc<unknown>(db, PROC.datos, {
      ClienteID: { type: ID, value: clienteId },
      PPU: { type: sql.VarChar(8), value: 'ppu' in busca ? busca.ppu : null },
      NroOperacion: {
        type: sql.VarChar(30),
        value: 'nroOperacion' in busca ? busca.nroOperacion : null,
      },
      MaestroID: { type: ID, value: 'id' in busca ? busca.id : null },
    });
    const fila = rows[0];
    return fila === undefined ? null : parseRow(PROC.datos, filaDatos, fila);
  };

  return {
    datos: (clienteId, ppu) => leerDatos(clienteId, { ppu }),
    datosPorId: (clienteId, id) => leerDatos(clienteId, { id }),
    datosContrato: (clienteId, nroOperacion) => leerDatos(clienteId, { nroOperacion }),

    async contrato(clienteId, nroOperacion) {
      const { rows } = await execProc(db, PROC.contrato, {
        NroOperacion: { type: sql.VarChar(50), value: nroOperacion },
        ClienteID: { type: ID, value: clienteId },
      });
      return rows.map((value) => parseRow(PROC.contrato, filaContrato, value));
    },

    async primera(clienteId, ppu) {
      const { rows } = await execProc<unknown>(db, PROC.primera, {
        ClienteID: { type: ID, value: clienteId },
        MaestroID: { type: ID, value: -1 },
        NroFactura: { type: ID, value: -1 },
        RutEmisorDocumento: { type: sql.VarChar(13), value: '-1' },
        PPU: { type: sql.VarChar(8), value: ppu },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.primera, filaPrimera, fila);
    },

    async nombrePorRut(rut) {
      const { rows } = await execProc<unknown>(db, PROC.nombreRut, {
        Rut: { type: sql.VarChar(15), value: rut },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.nombreRut, filaNombre, fila).RAZONSOCIAL;
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: ID, value: d.clienteId },
          MaestroID: { type: ID, value: d.id },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          NroDocumento: { type: ID, value: d.nroDocumento },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'M' },
          RutPropietarioActual: { type: sql.VarChar(13), value: d.rutPropietario },
          NombreRazonSocialPropietarioActual: {
            type: sql.VarChar(500),
            value: d.razonSocialPropietario,
          },
          DireccionPropietarioActual: { type: sql.VarChar(255), value: d.direccion },
          NumeroDireccionPropietarioActual: { type: sql.VarChar(10), value: d.numeroDireccion },
          ComplementoDireccionPropietarioActual: { type: sql.VarChar(128), value: d.complemento },
          ComunaPropietarioActual: { type: sql.VarChar(255), value: d.comuna },
          CiudadPropietarioActual: { type: sql.VarChar(255), value: d.ciudad },
          TituloMeraTenenciaID: { type: ID, value: d.tituloMeraTenenciaId },
          CalidadMeraTenenciaID: { type: ID, value: d.calidadMeroTenedorId },
          RutMeroTenedor: { type: sql.VarChar(13), value: d.rutMeroTenedor },
          NombreRazonSocialMeroTenedor: { type: sql.VarChar(500), value: d.razonSocialMeroTenedor },
          RutSolicitante: { type: sql.VarChar(13), value: d.rutSolicitante },
          TelefonoSolicitante: { type: sql.VarChar(50), value: d.telefonoSolicitante },
          TipoDocumento: { type: ID, value: d.tipoDocumentoId },
          NaturalezaDocumentoID: { type: ID, value: d.naturalezaDocumentoId },
          FechaDocumento: { type: sql.VarChar(10), value: d.fechaDocumento },
          LugarDocumentoID: { type: sql.VarChar(255), value: d.lugarDocumentoId },
          AutorizanteDocumentoID: { type: ID, value: d.notarioId },
          Tribunal: { type: sql.VarChar(255), value: d.tribunal },
          AnoCausa: { type: sql.SmallInt, value: d.anoCausa },
          FechaIngresoRNVM: { type: sql.VarChar(10), value: d.fechaIngresoRnvm },
          Folio: { type: ID, value: d.folio },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          Observaciones: { type: sql.VarChar(1024), value: d.observaciones },
          URLPdf: { type: sql.VarChar(1024), value: d.pdf },
          FechaAnotacion: { type: sql.VarChar(10), value: d.fechaAnotacion },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          Origen: { type: sql.VarChar(50), value: d.origen },
          EnviadoRegistro: { type: sql.Bit, value: d.anulaEnvioRegistro },
          EnviarRegistro: { type: sql.Bit, value: d.enviarRegistro },
          Correlativo: { type: sql.Int, value: d.correlativo },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          ValorNotaria: { type: sql.Float, value: d.valorNotaria },
          ValorTramita: { type: sql.Float, value: d.valorTramita },
          ValorAnotacion: { type: sql.Float, value: d.valorAnotacion },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          NroSolicitud: { type: ID, value: d.nroSolicitud },
          FechaSolicitud: { type: sql.VarChar(10), value: d.fechaSolicitud },
          chkRut: { type: sql.Bit, value: d.chkRut },
          chkEC: { type: sql.Bit, value: d.chkEc },
          NroBienes: { type: ID, value: d.nroBienes },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusId, output).Status;
    },
  };
}
