import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor, type ProcInputs } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  lista: 'spListadoControlPago_v2',
  reembolso: 'spGrabaReembolso_v2',
  cobros: 'spGrabaCobros_v2',
} as const;

const texto = z.string().nullable();
const numero = z.number().nullable();

// spListadoControlPago_v2 (db/scripts/018).
const filaLista = z.object({
  MaestroID: z.coerce.number().int(),
  Origen: texto,
  FechaRecepcionBanco: texto,
  FechaCargaLimbo: texto,
  TipoSolicitudID: texto,
  TipoSolicitud: texto,
  NroOperacion: texto,
  Material: texto,
  PPU: texto,
  RutCliente: texto,
  RutAdquirente: texto,
  RutMeroTenedor: texto,
  Estado: texto,
  Folio: numero,
  CorrelativoEntrega: numero,
  AnoCorrelativo: numero,
  NroDoctoReembolso: numero,
  PeriodoEntregaGastos: texto,
  FechaDepositoReembolso: texto,
  MontoReembolso: numero,
  NroFacturaCobro: numero,
  PeriodoEntregaCobro: texto,
  NroDoctoPagoCobro: texto,
  FechaDepositoCobro: texto,
  MontoFacturaCobro: numero,
  ValorTramita: numero,
  ValorInscripcion: numero,
  ValorTransferencia: numero,
  ValorNotaria: numero,
  ValorCAV: numero,
  ValorDespachoCorreo: numero,
  ValorAlzamientoTransferencia: numero,
  ValorAnotacion: numero,
  Total: z.coerce.number().int(),
  TotalReembolso: z.coerce.number(),
  TotalServicios: z.coerce.number(),
});

export type ControlPagoRow = z.infer<typeof filaLista>;

/** Filters as the procedures take them: '' or -1 when not used. */
export interface FiltroSp {
  clienteId: number;
  producto: string;
  ano: number;
  ppu: string;
  nroOperacion: string;
  recepcionDesde: string;
  recepcionHasta: string;
  correlativoDesde: number;
  correlativoHasta: number;
  entregaDesde: string;
  entregaHasta: string;
}

export interface Totales {
  total: number;
  totalReembolso: number;
  totalServicios: number;
}

export interface Reembolso {
  nroDocto: number | null;
  periodoEntrega: string;
  /** dd/mm/aaaa or ''. */
  fechaDeposito: string;
  monto: number | null;
}

export interface Cobro {
  nroFactura: number | null;
  periodoEntrega: string;
  nroDoctoPago: number | null;
  fechaDeposito: string;
  monto: number | null;
}

export interface ControlPagosRepository {
  lista(
    filtro: FiltroSp,
    page: number,
    pageSize: number,
  ): Promise<{ rows: ControlPagoRow[] } & Totales>;
  /** Returns how many records were assigned. */
  asignarReembolso(filtro: FiltroSp, datos: Reembolso): Promise<number>;
  asignarCobro(filtro: FiltroSp, datos: Cobro): Promise<number>;
}

function filtroInputs(f: FiltroSp): ProcInputs {
  return {
    ClienteID: { type: sql.Numeric(18, 0), value: f.clienteId },
    TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
    AnoProceso: { type: sql.Int, value: f.ano },
    PPU: { type: sql.VarChar(8), value: f.ppu },
    NroOperacion: { type: sql.VarChar(15), value: f.nroOperacion },
    RecepcionDesde: { type: sql.VarChar(10), value: f.recepcionDesde },
    RecepcionHasta: { type: sql.VarChar(10), value: f.recepcionHasta },
    CorrelativoDesde: { type: sql.Int, value: f.correlativoDesde },
    CorrelativoHasta: { type: sql.Int, value: f.correlativoHasta },
    EntregaDesde: { type: sql.VarChar(10), value: f.entregaDesde },
    EntregaHasta: { type: sql.VarChar(10), value: f.entregaHasta },
  };
}

const DOCUMENTO = sql.Decimal(10, 0);
const MONTO = sql.Decimal(12, 2);
const status = z.object({ Status: z.coerce.number().int().min(0) });

export function createControlPagosRepository(db: ProcExecutor): ControlPagosRepository {
  return {
    async lista(f, page, pageSize) {
      const { rows } = await execProc(db, PROC.lista, {
        ...filtroInputs(f),
        Pagina: { type: sql.Int, value: page },
        TamanoPagina: { type: sql.Int, value: pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC.lista, filaLista, value));
      const primera = parsed[0];
      return {
        rows: parsed,
        total: primera?.Total ?? 0,
        totalReembolso: primera?.TotalReembolso ?? 0,
        totalServicios: primera?.TotalServicios ?? 0,
      };
    },

    async asignarReembolso(f, d) {
      const { output } = await execProc(
        db,
        PROC.reembolso,
        {
          ...filtroInputs(f),
          NroDocto: { type: DOCUMENTO, value: d.nroDocto },
          FechaDeposito: { type: sql.VarChar(10), value: d.fechaDeposito },
          Monto: { type: MONTO, value: d.monto },
          PeriodoEntrega: { type: sql.VarChar(20), value: d.periodoEntrega },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.reembolso, status, output).Status;
    },

    async asignarCobro(f, d) {
      const { output } = await execProc(
        db,
        PROC.cobros,
        {
          ...filtroInputs(f),
          NroFactura: { type: DOCUMENTO, value: d.nroFactura },
          PeriodoEntrega: { type: sql.VarChar(10), value: d.periodoEntrega },
          NroDoctoPago: { type: DOCUMENTO, value: d.nroDoctoPago },
          FechaDeposito: { type: sql.VarChar(10), value: d.fechaDeposito },
          Monto: { type: MONTO, value: d.monto },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.cobros, status, output).Status;
    },
  };
}
