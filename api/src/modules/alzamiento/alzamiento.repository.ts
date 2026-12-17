import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spTraeDatosAlzamiento_v2',
  guardar: 'spInsertAlzamiento',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

// spTraeDatosAlzamiento_v2 (db/scripts/042).
const filaDatos = z.object({
  DesdeTransferencia: z.boolean(),
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  NroOperacion: texto,
  Material: texto,
  NroSolicitudRNVM: numero,
  FechaSolicitudRNVM: texto,
  Oficina: texto,
  EstadoRNVMID: numero,
  ObservacionID: numero,
  Comentario: texto,
  URLPDF: texto,
  EntregaAlzamiento: bit,
  TieneInscripcionOriginal: bit,
  AnotacionMeraTenencia: bit,
  AnotacionProhibiciones: bit,
  DeclaracionJurada: bit,
  MandatoCiaSeguro: bit,
  CopiaContratoLeasing: bit,
  FechaRecepcionBanco: texto,
  FechaIngresoRNVM: texto,
  ObservacionesLimbo: texto,
  Folio: numero,
  EscrituraAlzamiento: bit,
  Factura: bit,
  ActaEntreagaVoluntaria: bit,
  OrdenJudicial: bit,
  ValorNotaria: numero,
  ValorTramita: numero,
  ValorAlzamiento: numero,
  PPUDV: texto,
  OficinaSolicitudMT: texto,
  NroSolicitudMT: numero,
  FechaSolicitudMT: texto,
  EstadoTransferencia: texto,
  chkRut: bit,
  chkEC: bit,
  AnoFiltro: numero,
});

export type AlzamientoRow = z.infer<typeof filaDatos>;

/** What spInsertAlzamiento stores; empty values go as null, as the ASP sends them (chkEmpty). */
export interface GuardarAlzamiento {
  /** -1 = new. */
  id: number;
  clienteId: number;
  ppu: string;
  nroOperacion: string | null;
  material: string | null;
  nroSolicitudRnvm: number | null;
  fechaSolicitudRnvm: string | null;
  oficina: string | null;
  /** -1 = none, as the ASP sends "-- Seleccione --". */
  estadoId: number;
  observacionEntregaId: number;
  comentario: string | null;
  pdf: string | null;
  entregaAlzamiento: boolean;
  inscripcionOriginal: boolean;
  anotacionMeraTenencia: boolean;
  anotacionProhibiciones: boolean;
  declaracionJurada: boolean;
  mandatoSeguro: boolean;
  copiaContratoLeasing: boolean;
  fechaRecepcionBanco: string | null;
  fechaIngresoRnvm: string | null;
  observacionesLimbo: string | null;
  folio: number | null;
  escrituraAlzamiento: boolean;
  factura: boolean;
  actaEntregaVoluntaria: boolean;
  ordenJudicial: boolean;
  valorNotaria: number | null;
  valorTramita: number | null;
  valorAnotacion: number | null;
  ppuDv: string | null;
  oficinaSolicitudMt: string | null;
  nroSolicitudMt: number | null;
  fechaSolicitudMt: string | null;
  chkRut: boolean;
  chkEc: boolean;
  anoFiltro: number;
}

export interface AlzamientoRepository {
  /** The Alzamiento of the client with that PPU or, without one, the data of its Transferencia. */
  datos(clienteId: number, ppu: string): Promise<AlzamientoRow | null>;
  guardar(datos: GuardarAlzamiento): Promise<number>;
}

const statusId = z.object({ Status: z.coerce.number().int().positive() });

export function createAlzamientoRepository(db: ProcExecutor): AlzamientoRepository {
  return {
    async datos(clienteId, ppu) {
      const { rows } = await execProc<unknown>(db, PROC.datos, {
        ClienteID: { type: ID, value: clienteId },
        PPU: { type: sql.VarChar(8), value: ppu },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.datos, filaDatos, fila);
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: ID, value: d.clienteId },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'A' },
          MaestroID: { type: ID, value: d.id },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          Material: { type: sql.VarChar(128), value: d.material },
          NroSolicitudRNVM: { type: ID, value: d.nroSolicitudRnvm },
          FechaSolicitudRNVM: { type: sql.VarChar(10), value: d.fechaSolicitudRnvm },
          OficinaRNVM: { type: sql.VarChar(128), value: d.oficina },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          ObservacionID: { type: ID, value: d.observacionEntregaId },
          Observaciones: { type: sql.VarChar(1024), value: d.comentario },
          PDF: { type: sql.VarChar(255), value: d.pdf },
          EntregaAlzamiento: { type: sql.Bit, value: d.entregaAlzamiento },
          InscripcionOriginal: { type: sql.Bit, value: d.inscripcionOriginal },
          AnotacionMeraTenencia: { type: sql.Bit, value: d.anotacionMeraTenencia },
          AnotacionProhibiciones: { type: sql.Bit, value: d.anotacionProhibiciones },
          DeclaracionJurada: { type: sql.Bit, value: d.declaracionJurada },
          MandatoCompaniaSeguro: { type: sql.Bit, value: d.mandatoSeguro },
          CopiaContratoLeasing: { type: sql.Bit, value: d.copiaContratoLeasing },
          FechaRecepcion: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          FechaIngresoRNVM: { type: sql.VarChar(10), value: d.fechaIngresoRnvm },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          Folio: { type: ID, value: d.folio },
          EscrituraAlzamiento: { type: sql.Bit, value: d.escrituraAlzamiento },
          Factura: { type: sql.Bit, value: d.factura },
          ActaEntreagaVoluntaria: { type: sql.Bit, value: d.actaEntregaVoluntaria },
          OrdenJudicial: { type: sql.Bit, value: d.ordenJudicial },
          ValorNotaria: { type: sql.Float, value: d.valorNotaria },
          ValorTramita: { type: sql.Float, value: d.valorTramita },
          ValorAlzamiento: { type: sql.Float, value: d.valorAnotacion },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          OficinaSolicitudMT: { type: sql.VarChar(20), value: d.oficinaSolicitudMt },
          NroSolicitudMT: { type: sql.Decimal(15, 0), value: d.nroSolicitudMt },
          FechaSolicitudMT: { type: sql.VarChar(10), value: d.fechaSolicitudMt },
          chkRut: { type: sql.Bit, value: d.chkRut },
          chkEC: { type: sql.Bit, value: d.chkEc },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusId, output).Status;
    },
  };
}
