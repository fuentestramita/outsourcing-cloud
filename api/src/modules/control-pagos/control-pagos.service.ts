import type { ColumnaExcel } from '../../shared/excel.js';
import type { ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import type {
  ControlPagoRow,
  ControlPagosRepository,
  FiltroSp,
  Totales,
} from './control-pagos.repository.js';
import {
  TODOS_LOS_ANOS,
  type DatosCobro,
  type DatosReembolso,
  type FiltrosControlPago,
  type ListaControlPagoQuery,
  type ModoExcel,
  type ProductoControlPago,
} from './control-pagos.schemas.js';

/**
 * Columns are chosen by the product of the filter, as lstControlPagos.asp does: with "all
 * products" the Transferencia layout is used.
 */
export type Vista = ProductoControlPago;

export interface ControlPago {
  id: number;
  origen: string;
  fechaRecepcionBanco: string;
  /** Load date of Reingreso (FechaCargaLimbo). */
  fechaCarga: string;
  tipoProducto: string;
  nroOperacion: string;
  material: string;
  ppu: string;
  /** Adquirente in Transferencia, mero tenedor in Mera Tenencia, client in the other products. */
  rut: string;
  estado: string;
  folio: number | null;
  /** Expected delivery PDF name, in the client's folder. */
  pdf: string | null;
  nroDoctoReembolso: number | null;
  periodoEntregaReembolso: string;
  fechaDepositoReembolso: string;
  montoReembolso: number | null;
  nroFacturaCobro: number | null;
  periodoEntregaCobro: string;
  nroDoctoPagoCobro: string;
  fechaDepositoCobro: string;
  montoFacturaCobro: number | null;
  valorServicio: number | null;
  valorInscripcion: number | null;
  valorTransferencia: number | null;
  valorNotaria: number | null;
  valorCav: number | null;
  valorCorreo: number | null;
  valorTgr: number | null;
  valorAnotacion: number | null;
}

/** A row of the list: with the link to its delivery PDF when the file exists. */
export interface FilaControlPago extends ControlPago {
  enlacePdf: EnlaceArchivo | null;
}

export interface PaginaControlPagos extends Totales {
  vista: Vista;
  items: FilaControlPago[];
  page: number;
  pageSize: number;
}

/** Rows read per block when exporting. */
export const BLOQUE_EXCEL = 5000;

const t = (valor: string | null): string => (valor ?? '').trim();

/** Prefix of the delivery PDF in the ASP ("TE12-2024.pdf"). Reingreso MT uses the Reingreso one. */
const PREFIJO_PDF: Record<Vista, string> = { T: 'TE', P: 'PE', M: 'ME', R: 'RE', A: 'AE', D: 'RE' };

function rutDe(vista: Vista, r: ControlPagoRow): string {
  if (vista === 'T') return t(r.RutAdquirente);
  if (vista === 'M') return t(r.RutMeroTenedor);
  return t(r.RutCliente);
}

function toControlPago(vista: Vista, r: ControlPagoRow): ControlPago {
  return {
    id: r.MaestroID,
    origen: t(r.Origen),
    fechaRecepcionBanco: t(r.FechaRecepcionBanco),
    fechaCarga: t(r.FechaCargaLimbo),
    tipoProducto: t(r.TipoSolicitud),
    nroOperacion: t(r.NroOperacion),
    material: t(r.Material),
    ppu: t(r.PPU),
    rut: rutDe(vista, r),
    estado: t(r.Estado),
    folio: r.Folio,
    pdf:
      r.CorrelativoEntrega === null
        ? null
        : `${PREFIJO_PDF[vista]}${String(r.CorrelativoEntrega)}-${String(r.AnoCorrelativo ?? '')}.pdf`,
    nroDoctoReembolso: r.NroDoctoReembolso,
    periodoEntregaReembolso: t(r.PeriodoEntregaGastos),
    fechaDepositoReembolso: t(r.FechaDepositoReembolso),
    montoReembolso: r.MontoReembolso,
    nroFacturaCobro: r.NroFacturaCobro,
    periodoEntregaCobro: t(r.PeriodoEntregaCobro),
    nroDoctoPagoCobro: t(r.NroDoctoPagoCobro),
    fechaDepositoCobro: t(r.FechaDepositoCobro),
    montoFacturaCobro: r.MontoFacturaCobro,
    valorServicio: r.ValorTramita,
    valorInscripcion: r.ValorInscripcion,
    valorTransferencia: r.ValorTransferencia,
    valorNotaria: r.ValorNotaria,
    valorCav: r.ValorCAV,
    valorCorreo: r.ValorDespachoCorreo,
    valorTgr: r.ValorAlzamientoTransferencia,
    valorAnotacion: r.ValorAnotacion,
  };
}

type Columna = ColumnaExcel<ControlPago>;

const ENTERO = '#,##0';
const DECIMAL = '#,##0.00';
const txt = (titulo: string, ancho: number, valor: (r: ControlPago) => string | number | null) =>
  ({ titulo, ancho, valor }) satisfies Columna;
const num = (titulo: string, formato: string, valor: (r: ControlPago) => number | null) =>
  ({ titulo, ancho: 14, formato, valor }) satisfies Columna;

/*
 * Titles are exactly the ASP ones, per product: the client names the same data differently in
 * each product (user decision, 2026-12-15). Do not normalize them.
 */
const C = {
  origen: txt('Origen', 14, (r) => r.origen),
  recepcion: txt('Fecha Recepción Banco', 12, (r) => r.fechaRecepcionBanco),
  // Alzamiento: same data, the ASP title.
  ingresoRnvm: txt('Fecha Ingreso RNVM', 12, (r) => r.fechaRecepcionBanco),
  carga: txt('Fecha Carga', 12, (r) => r.fechaCarga),
  tipo: txt('Tipo Producto', 18, (r) => r.tipoProducto),
  operacion: txt('Nro.Operación', 14, (r) => r.nroOperacion),
  material: txt('N°Material/Bien', 16, (r) => r.material),
  ppu: txt('PPU', 9, (r) => r.ppu),
  rut: txt('RUT Cliente', 13, (r) => r.rut),
  estado: txt('Estado RNVM', 18, (r) => r.estado),
  folio: txt('Folio', 10, (r) => r.folio),
  nroDoctoReembolso: txt('Docto.Reembolso', 14, (r) => r.nroDoctoReembolso),
  // Transferencia says "Periodo Entrega Reembolso"; the other products, "Periodo Entrega".
  periodoReembolsoT: txt('Periodo Entrega Reembolso', 14, (r) => r.periodoEntregaReembolso),
  periodoReembolso: txt('Periodo Entrega', 14, (r) => r.periodoEntregaReembolso),
  fechaReembolso: txt('Fecha Deposito', 12, (r) => r.fechaDepositoReembolso),
  montoReembolso: num('Monto Reembolso', ENTERO, (r) => r.montoReembolso),
  nroFactura: txt('Nro.Factura Cobro', 14, (r) => r.nroFacturaCobro),
  periodoCobro: txt('Periodo Entrega', 12, (r) => r.periodoEntregaCobro),
  nroDoctoPago: txt('Nro.Docto.Pago', 14, (r) => r.nroDoctoPagoCobro),
  fechaCobro: txt('Fecha Deposito Cobro', 12, (r) => r.fechaDepositoCobro),
  montoCobro: num('Monto Factura Cobro', ENTERO, (r) => r.montoFacturaCobro),
  servicio: num('Valor Servicio', DECIMAL, (r) => r.valorServicio),
  primera: num('Valor Primera', ENTERO, (r) => r.valorInscripcion),
  transferencia: num('Valor Transferencia', ENTERO, (r) => r.valorTransferencia),
  anotacion: num('Valor Anotación', ENTERO, (r) => r.valorAnotacion),
  notaria: num('Valor Notaria', ENTERO, (r) => r.valorNotaria),
  cav: num('Valor CAV', ENTERO, (r) => r.valorCav),
  correo: num('Valor Correo', DECIMAL, (r) => r.valorCorreo),
  tgr: num('Valor TGR', ENTERO, (r) => r.valorTgr),
} as const;

/** Identification columns of each layout, in the order of the ASP. */
const BASE: Record<Vista, readonly Columna[]> = {
  T: [C.origen, C.tipo, C.operacion, C.ppu, C.rut, C.estado, C.folio],
  P: [C.recepcion, C.tipo, C.operacion, C.material, C.ppu, C.rut, C.estado, C.folio],
  M: [C.origen, C.recepcion, C.tipo, C.operacion, C.ppu, C.rut, C.estado, C.folio],
  R: [C.carga, C.tipo, C.operacion, C.material, C.ppu, C.rut, C.folio],
  A: [C.ingresoRnvm, C.tipo, C.operacion, C.material, C.ppu, C.rut, C.estado, C.folio],
  D: [C.recepcion, C.tipo, C.operacion, C.material, C.origen, C.ppu, C.rut, C.estado, C.folio],
};

/** Expense columns (what is reimbursed) of each layout. */
const GASTOS: Record<Vista, readonly Columna[]> = {
  T: [C.transferencia, C.notaria, C.cav, C.correo, C.tgr],
  P: [C.primera, C.notaria, C.cav, C.correo],
  M: [C.anotacion, C.notaria, C.cav, C.correo],
  R: [C.notaria, C.cav, C.correo],
  A: [C.notaria, C.cav, C.correo],
  D: [C.notaria, C.cav, C.correo],
};

const reembolso = (vista: Vista) => [
  C.nroDoctoReembolso,
  vista === 'T' ? C.periodoReembolsoT : C.periodoReembolso,
  C.fechaReembolso,
  C.montoReembolso,
];
const COBRO = [
  C.nroFactura,
  C.periodoCobro,
  C.nroDoctoPago,
  C.fechaCobro,
  C.montoCobro,
  C.servicio,
];

/** Columns of lstControlPagosExcel.asp: "Exportar Reembolso" and "Exportar Cobros". */
export function columnasExcel(vista: Vista, modo: ModoExcel): readonly Columna[] {
  return [...BASE[vista], ...(modo === 'reembolso' ? reembolso(vista) : COBRO), ...GASTOS[vista]];
}

export const vistaDe = (q: FiltrosControlPago): Vista => q.producto ?? 'T';

function filtroSp(clienteId: number, q: FiltrosControlPago): FiltroSp {
  return {
    clienteId,
    producto: q.producto ?? '',
    ano: q.ano === TODOS_LOS_ANOS ? -1 : q.ano,
    ppu: q.ppu ?? '',
    nroOperacion: q.nroOperacion ?? '',
    recepcionDesde: q.recepcionDesde ?? '',
    recepcionHasta: q.recepcionHasta ?? '',
    correlativoDesde: q.correlativoDesde ?? -1,
    correlativoHasta: q.correlativoHasta ?? -1,
    entregaDesde: q.entregaDesde ?? '',
    entregaHasta: q.entregaHasta ?? '',
  };
}

/** Control de pagos of the active client (lstControlPagos.asp and lstControlPagosExcel.asp). */
export function createControlPagosService(
  repository: ControlPagosRepository,
  archivos: ArchivosService,
) {
  return {
    async lista(contexto: ContextoCliente, q: ListaControlPagoQuery): Promise<PaginaControlPagos> {
      const vista = vistaDe(q);
      const { rows, ...totales } = await repository.lista(
        filtroSp(contexto.clienteId, q),
        q.page,
        q.pageSize,
      );
      const items = rows.map((r) => toControlPago(vista, r));
      // The ASP linked the name without checking it: here only the files that exist.
      const enlaces = await archivos.enlaces(
        contexto,
        items.map(({ pdf }) => ({ carpeta: contexto.carpeta, candidatos: pdf ? [pdf] : [] })),
      );
      return {
        vista,
        items: items.map((item, i) => ({ ...item, enlacePdf: enlaces[i] ?? null })),
        ...totales,
        page: q.page,
        pageSize: q.pageSize,
      };
    },

    /** Every matching row, read in pages of BLOQUE_EXCEL. */
    async *excel(clienteId: number, q: FiltrosControlPago): AsyncGenerator<ControlPago> {
      const vista = vistaDe(q);
      const filtro = filtroSp(clienteId, q);
      for (let page = 1; ; page++) {
        const { rows } = await repository.lista(filtro, page, BLOQUE_EXCEL);
        for (const r of rows) yield toControlPago(vista, r);
        if (rows.length < BLOQUE_EXCEL) return;
      }
    },

    /** "Asignar reembolso de gastos": replaces the reimbursement of every row of the list. */
    async asignarReembolso(clienteId: number, filtros: FiltrosControlPago, d: DatosReembolso) {
      const asignados = await repository.asignarReembolso(filtroSp(clienteId, filtros), d);
      return { asignados };
    },

    /** "Asignar cobro de servicios": replaces the service charge of every row of the list. */
    async asignarCobro(clienteId: number, filtros: FiltrosControlPago, d: DatosCobro) {
      const asignados = await repository.asignarCobro(filtroSp(clienteId, filtros), d);
      return { asignados };
    },
  };
}

export type ControlPagosService = ReturnType<typeof createControlPagosService>;
