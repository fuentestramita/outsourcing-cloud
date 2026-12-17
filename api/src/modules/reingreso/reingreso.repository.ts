import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spTraeDatosReingreso',
  guardar: 'spInsertReingreso',
  rechazos: 'spTraeDatosRechazo',
  borrarRechazos: 'spDeleteRechazos',
  insertarRechazo: 'spInsertRechazos',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

const filaDatos = z.object({
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  NroOperacion: texto,
  NroSolicitudRNVM: numero,
  Oficina: texto,
  Material: texto,
  FechaIngresoRNVM: texto,
  EstadoRNVMID: numero,
  OficinaRechazo: texto,
  CausaRechazo: texto,
  SolicitudBanco: bit,
  FechaSolicitudBanco: texto,
  DocumentoSolicitados: texto,
  TieneListadoR: bit,
  IndicarAlerta: bit,
  CorrelativoEntrega: numero,
  UrlPDF: texto,
  ReenviarLimbo: bit,
  ObservacionesLimbo: texto,
  Folio: numero,
  FechaRecepcionBanco: z.date().nullable(),
  PPUDV: texto,
  chkRut: bit,
  chkEC: bit,
  AnoFiltro: numero,
});

export type ReingresoRow = z.infer<typeof filaDatos>;

const filaRechazo = z.object({
  NroSolicitud: numero,
  Fecha: z.date().nullable(),
  Observaciones: texto,
});

export type RechazoRow = z.infer<typeof filaRechazo>;

/** What spInsertReingreso stores. Empty dates go as null (the ASP sent '' and stored 01/01/1900). */
export interface GuardarReingreso {
  /** -1 = new. */
  id: number;
  clienteId: number;
  ppu: string;
  nroOperacion: string;
  nroSolicitudRnvm: number | null;
  oficina: string;
  material: string;
  fechaSolicitudRnvm: string | null;
  /** -1 = none, as the ASP sends "-- Seleccione --". */
  estadoId: number;
  oficinaRechazo: string;
  causaRechazo: string;
  solicitudBanco: boolean;
  fechaSolicitudBanco: string | null;
  documentosSolicitados: string;
  entregaListado: boolean;
  avisoCav: boolean;
  pdf: string;
  correlativoEntrega: number | null;
  reenviarLimbo: boolean | null;
  observacionesLimbo: string | null;
  folio: number | null;
  fechaRecepcionBanco: string | null;
  ppuDv: string | null;
  chkRut: boolean;
  chkEc: boolean;
  anoFiltro: number;
}

export interface NuevoRechazo {
  nroSolicitud: number;
  fecha: string | null;
  oficina: string;
}

export interface ReingresoRepository {
  /** The Reingreso of the client with that PPU (id -1 = any id). */
  datos(clienteId: number, ppu: string): Promise<ReingresoRow | null>;
  rechazos(id: number): Promise<RechazoRow[]>;
  guardar(datos: GuardarReingreso): Promise<number>;
  /** Replaces the rechazos of a Maestro. */
  guardarRechazos(id: number, rechazos: readonly NuevoRechazo[]): Promise<void>;
}

const statusId = z.object({ Status: z.coerce.number().int().positive() });

export function createReingresoRepository(db: ProcExecutor): ReingresoRepository {
  return {
    async datos(clienteId, ppu) {
      const { rows } = await execProc<unknown>(db, PROC.datos, {
        MaestroID: { type: ID, value: -1 },
        ClienteID: { type: ID, value: clienteId },
        PPU: { type: sql.VarChar(8), value: ppu },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.datos, filaDatos, fila);
    },

    async rechazos(id) {
      const { rows } = await execProc(db, PROC.rechazos, { MaestroID: { type: ID, value: id } });
      return rows.map((value) => parseRow(PROC.rechazos, filaRechazo, value));
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: ID, value: d.clienteId },
          MaestroID: { type: ID, value: d.id },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'R' },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          NroSolicitudRNVM: { type: ID, value: d.nroSolicitudRnvm },
          Oficina: { type: sql.VarChar(128), value: d.oficina },
          Material: { type: sql.VarChar(128), value: d.material },
          FechaSolicitudRNVM: { type: sql.VarChar(10), value: d.fechaSolicitudRnvm },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          OficinaRechazo: { type: sql.VarChar(128), value: d.oficinaRechazo },
          CausalRechazo: { type: sql.VarChar(128), value: d.causaRechazo },
          SolicitudABanco: { type: sql.Bit, value: d.solicitudBanco },
          FechaSolicitud: { type: sql.VarChar(10), value: d.fechaSolicitudBanco },
          DocumentosSolicitados: { type: sql.VarChar(2048), value: d.documentosSolicitados },
          TieneListadoR: { type: sql.Bit, value: d.entregaListado },
          AvisoCAV: { type: sql.Bit, value: d.avisoCav },
          PDF: { type: sql.VarChar(255), value: d.pdf },
          Correlativo: { type: sql.Int, value: d.correlativoEntrega },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          Folio: { type: ID, value: d.folio },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          chkRut: { type: sql.Bit, value: d.chkRut },
          chkEC: { type: sql.Bit, value: d.chkEc },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusId, output).Status;
    },

    async guardarRechazos(id, rechazos) {
      await execProc(
        db,
        PROC.borrarRechazos,
        { MaestroID: { type: ID, value: id } },
        { Status: ID },
      );
      for (const r of rechazos) {
        await execProc(
          db,
          PROC.insertarRechazo,
          {
            MaestroID: { type: ID, value: id },
            NroSolicitud: { type: ID, value: r.nroSolicitud },
            Fecha: { type: sql.VarChar(10), value: r.fecha },
            Observaciones: { type: sql.VarChar(1024), value: r.oficina },
          },
          { Status: ID },
        );
      }
    },
  };
}
