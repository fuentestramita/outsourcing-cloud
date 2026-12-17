import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor, type ProcInputs } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  lista: 'spListadoProducto_v2',
  despacho: 'spListadoDespachoCorreo_v2',
  asignar: 'spAsignaProducto_v2',
  eliminar: 'spDeleteProducto_v2',
  estados: 'spListaEstados',
  cliente: 'spGetDatosCliente',
  etiquetas: 'spGetLabelExcel',
} as const;

/** A cell as the driver returns it. Each layout decides how to show it (productos.columnas.ts). */
const valor = z.union([z.string(), z.number(), z.boolean(), z.date(), z.null()]);
export type Valor = z.infer<typeof valor>;

/**
 * Columns of spListadoProducto_v2 (db/scripts/024). Every name is required so a change in the
 * procedure fails loudly instead of showing empty columns.
 */
export const CAMPOS_PRODUCTO = [
  'MaestroID',
  'TipoSolicitudID',
  'TipoSolicitud',
  'PPU',
  'NroOperacion',
  'Origen',
  'Material',
  'Folio',
  'Oficina',
  'NroSolicitudRNVM',
  'Estado',
  'ObservacionID',
  'NroFactura',
  'NroDocumento',
  'CorrelativoEntrega',
  'AnoCorrelativo',
  'AnoFiltro',
  'CorrelativoCarga',
  'SLA',
  'ClaveCorreo',
  'CodigoDespachoCorreo',
  'Contacto',
  'TelefonoContacto',
  'EmailContacto',
  'Observaciones',
  'FechaRecepcionBanco',
  'FechaIngresoRNVM',
  'FechaSolicitudRNVM',
  'FechaDigitado',
  'FechaAlerta',
  'FechaAnotacion',
  'FechaDocumento',
  'FechaCargaBanco',
  'FechaCargaLimbo',
  'FechaSolicitudBanco',
  'FechaIngresoTag',
  'FechaRecepcionPadron',
  'VctoCtoL',
  'FechaEntregaCorreo',
  'FechaRecepcionPlaca',
  'FechaEntregaPadron',
  'FechaAceptado',
  'EstadoAlzamiento',
  'EstadoMT',
  'NroOperacionMT',
  'EstadoPrimera',
  'NroOperacionPrimeraOP',
  'NroOperacionTR',
  'NroDocumentoPrimera',
  'RutEmisorDocumento',
  'RazonSocialProveedor',
  'LugarDocumento',
  'AvaluoFiscal',
  'DerechoMunicipal',
  'PrecioVenta',
  'Notario',
  'AutorizanteDocumento',
  'TipoDocumento',
  'NaturalezaAdquisicion',
  'Tribunal',
  'AnoCausa',
  'RutCliente',
  'RazonSocialCliente',
  'RutPropietarioActual',
  'NombreRazonSocialPropietarioActual',
  'RutAdquirente',
  'NombreRazonSocialAdquirente',
  'DireccionAdquirente',
  'NumeroDireccionAdquirente',
  'ComplementoDireccionAdquirente',
  'ComunaAdquirente',
  'CiudadAdquirente',
  'RutMeroTenedor',
  'NombreRazonSocialMeroTenedor',
  'TituloMeraTenencia',
  'CalidadMeroTenedor',
  'RutSolicitante',
  'TelefonoSolicitante',
  'RutRepresentanteLegal',
  'NombreRepresentanteLegal',
  'DomicilioCliente',
  'NumDomicilioCliente',
  'ComplementoCliente',
  'ComunaCliente',
  'CiudadCliente',
  'Ejecutivo',
  'Sucursal',
  'NroValija',
  'NroBienes',
  'PreTransRUTProActual',
  'TipoVehiculo',
  'Marca',
  'Modelo',
  'Color',
  'AnoFabricacion',
  'NroMotor',
  'NroChasis',
  'NroSerieVIN',
  'NroVIN',
  'NroPuertas',
  'NroAsientos',
  'Carga',
  'UnidadCarga',
  'PesoBruto',
  'UnidadPeso',
  'Traccion',
  'PotenciaMotor',
  'UnidadPotencia',
  'Carroceria',
  'OtraCarroceria',
  'NroEjesDisponibles',
  'DVPPU',
  'DescripcionBien',
  'TieneInscripcionOriginal',
  'AnotacionMeraTenencia',
  'AnotacionProhibiciones',
  'DeclaracionJurada',
  'MandatoCiaSeguro',
  'CopiaContratoLeasing',
  'CodigoMoneda',
  'ValorCuota',
  'Iva',
  'EstadoOperacion',
  'Limitaciones',
  'ZonaFranca',
  'MeraTenencia',
  'RechazoPrimera',
  'TieneTAG',
  'F88',
  'ValorF88',
  'ValorInscripcion',
  'ValorTramita',
  'ValorNotaria',
  'ValorTransferencia',
  'ValorCAV',
  'ValorAlzamientoTransferencia',
  'ValorAnotacion',
  'ValorDespachoCorreo',
  'ImpuestoTGR',
  'ObservacionCorreo',
] as const;

export type CampoProducto = (typeof CAMPOS_PRODUCTO)[number];
export type FilaProducto = Record<CampoProducto, Valor>;

const filaProducto = z
  .object({ Total: z.coerce.number().int() })
  .extend(
    Object.fromEntries(CAMPOS_PRODUCTO.map((c) => [c, valor])) as Record<
      CampoProducto,
      typeof valor
    >,
  );

// spListadoDespachoCorreo_v2 (db/scripts/025).
const filaDespacho = z.object({
  Total: z.coerce.number().int(),
  MaestroID: z.coerce.number().int(),
  PPU: z.string().nullable(),
  NroOperacion: z.string().nullable(),
  TipoSolicitudID: z.string().nullable(),
  TipoSolicitud: z.string().nullable(),
  FechaRecepcionBanco: z.date().nullable(),
  ClaveCorreo: z.string().nullable(),
  RutCliente: z.string().nullable(),
  CodigoDespachoCorreo: z.string().nullable(),
  FechaEntregaCorreo: z.string().nullable(),
  ObservacionDespachoCorreo: z.string().nullable(),
  ObservacionCorreo: z.string().nullable(),
  FechaRecepcionPadron: z.string().nullable(),
});
export type FilaDespacho = Omit<z.infer<typeof filaDespacho>, 'Total'>;

const estado = z.object({ EstadoID: z.coerce.number().int(), Estado: z.string().nullable() });
const datosCliente = z.object({
  RutCliente: z.string().nullable(),
  Cliente: z.string().nullable(),
});

// spGetLabelExcel: Nombre, NroOperacion, TipoVehiculo, Ejecutivo, Sucursal, PPU, Direccion, Comuna, Ciudad.
const etiqueta = z.object({
  Nombre: z.string().nullable(),
  NroOperacion: z.string().nullable(),
  TipoVehiculo: z.string().nullable(),
  Ejecutivo: z.string().nullable(),
  Sucursal: z.string().nullable(),
  PPU: z.string().nullable(),
  Direccion: z.string().nullable(),
  Comuna: z.string().nullable(),
  Ciudad: z.string().nullable(),
});
export type Etiqueta = z.infer<typeof etiqueta>;

/** Filters as spListadoProducto_v2 / spAsignaProducto_v2 take them ('' / 0 / -1 = not used). */
export interface FiltroSp {
  clienteId: number;
  producto: string;
  ppu: string;
  nroOperacion: string;
  digitacionDesde: string;
  digitacionHasta: string;
  ingresoRnvmDesde: string;
  ingresoRnvmHasta: string;
  recepcionDesde: string;
  recepcionHasta: string;
  cargaBancoDesde: string;
  cargaBancoHasta: string;
  /** Comma separated ids, '-1' = all. */
  estados: string;
  correlativoDesde: number;
  correlativoHasta: number;
  origen: string;
  /** Comma separated years, '-1' = all. */
  anos: string;
  rut: string;
  correlativoCarga: number;
  tag: boolean;
  solicitaDespacho: boolean;
  chkRut: boolean;
  chkEc: boolean;
  chkF88: boolean;
  nroDocumento: number;
  sla: string;
  soloAlerta: boolean;
}

export interface Asignacion {
  fechaIngresoRnvm: boolean;
  fechaAnotacion: boolean;
  asignaFolio: boolean;
  folio: number | null;
  asignaOficina: boolean;
  oficina: string;
  /** <= 0 = no change. */
  estado: number;
  reenviarLimbo: boolean;
  correlativoEntrega: number;
  claveCorreo: string;
  /** -2 = keep, -1 = all, or a year. */
  anoFiltro: number;
  origen: string;
  observaciones: string;
  enviarRegistro: boolean;
  sla: string;
}

export interface Pagina<T> {
  rows: T[];
  total: number;
}

export interface ProductosRepository {
  lista(filtro: FiltroSp, page: number, pageSize: number): Promise<Pagina<FilaProducto>>;
  despacho(filtro: FiltroSp, page: number, pageSize: number): Promise<Pagina<FilaDespacho>>;
  /** Returns how many records were updated. */
  asignar(filtro: FiltroSp, datos: Asignacion): Promise<number>;
  /** Deletes the records of the client; returns how many. */
  eliminar(clienteId: number, ids: readonly number[]): Promise<number>;
  estados(): Promise<{ id: number; nombre: string }[]>;
  datosCliente(clienteId: number): Promise<{ rut: string; nombre: string } | null>;
  etiquetas(
    clienteId: number,
    producto: string,
    correlativo: number,
    ano: number,
  ): Promise<Etiqueta[]>;
}

const ID = sql.Numeric(18, 0);

function filtroInputs(f: FiltroSp): ProcInputs {
  return {
    ClienteID: { type: ID, value: f.clienteId },
    TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
    PPU: { type: sql.VarChar(8), value: f.ppu },
    NroOperacion: { type: sql.VarChar(15), value: f.nroOperacion },
    DigitacionDesde: { type: sql.VarChar(10), value: f.digitacionDesde },
    DigitacionHasta: { type: sql.VarChar(10), value: f.digitacionHasta },
    IngresoRnvmDesde: { type: sql.VarChar(10), value: f.ingresoRnvmDesde },
    IngresoRnvmHasta: { type: sql.VarChar(10), value: f.ingresoRnvmHasta },
    RecepcionDesde: { type: sql.VarChar(10), value: f.recepcionDesde },
    RecepcionHasta: { type: sql.VarChar(10), value: f.recepcionHasta },
    CargaBancoDesde: { type: sql.VarChar(10), value: f.cargaBancoDesde },
    CargaBancoHasta: { type: sql.VarChar(10), value: f.cargaBancoHasta },
    Estados: { type: sql.VarChar(800), value: f.estados },
    NroSolicitud: { type: ID, value: 0 },
    CorrelativoDesde: { type: ID, value: f.correlativoDesde },
    CorrelativoHasta: { type: ID, value: f.correlativoHasta },
    Origen: { type: sql.VarChar(50), value: f.origen },
    AnosProceso: { type: sql.VarChar(800), value: f.anos },
    Rut: { type: sql.VarChar(13), value: f.rut },
    CorrelativoCarga: { type: sql.SmallInt, value: f.correlativoCarga },
    Tag: { type: sql.Bit, value: f.tag },
    SolicitaDespacho: { type: sql.Bit, value: f.solicitaDespacho },
    ChkRut: { type: sql.Bit, value: f.chkRut },
    ChkEC: { type: sql.Bit, value: f.chkEc },
    ChkF88: { type: sql.Bit, value: f.chkF88 },
    NroDocumento: { type: ID, value: f.nroDocumento },
    SLA: { type: sql.VarChar(10), value: f.sla },
  };
}

/** The Despacho Correo procedure takes one year and one state; the schema already checks it. */
function despachoInputs(f: FiltroSp): ProcInputs {
  return {
    ClienteID: { type: ID, value: f.clienteId },
    PPU: { type: sql.VarChar(8), value: f.ppu },
    NroOperacion: { type: sql.VarChar(15), value: f.nroOperacion === '' ? '0' : f.nroOperacion },
    DigitacionDesde: { type: sql.VarChar(10), value: f.digitacionDesde },
    IngresoRnvmDesde: { type: sql.VarChar(10), value: f.ingresoRnvmDesde },
    RecepcionDesde: { type: sql.VarChar(10), value: f.recepcionDesde },
    Estado: { type: ID, value: Number(f.estados) },
    NroSolicitud: { type: ID, value: 0 },
    CorrelativoDesde: { type: ID, value: f.correlativoDesde },
    EnAlerta: { type: sql.Bit, value: f.soloAlerta },
    Origen: { type: sql.VarChar(50), value: f.origen },
    CargaBancoDesde: { type: sql.VarChar(10), value: f.cargaBancoDesde },
    DigitacionHasta: { type: sql.VarChar(10), value: f.digitacionHasta },
    IngresoRnvmHasta: { type: sql.VarChar(10), value: f.ingresoRnvmHasta },
    RecepcionHasta: { type: sql.VarChar(10), value: f.recepcionHasta },
    CargaBancoHasta: { type: sql.VarChar(10), value: f.cargaBancoHasta },
    CorrelativoHasta: { type: ID, value: f.correlativoHasta },
    AnoProceso: { type: sql.Int, value: Number(f.anos) },
    Rut: { type: sql.VarChar(13), value: f.rut },
    CorrelativoCarga: { type: sql.SmallInt, value: f.correlativoCarga },
    Tag: { type: sql.Bit, value: f.tag },
    SolicitaDespacho: { type: sql.Bit, value: f.solicitaDespacho },
  };
}

const paginado = (page: number, pageSize: number): ProcInputs => ({
  Pagina: { type: sql.Int, value: page },
  TamanoPagina: { type: sql.Int, value: pageSize },
});

const status = z.object({ Status: z.coerce.number().int().min(0) });

export function createProductosRepository(db: ProcExecutor): ProductosRepository {
  return {
    async lista(f, page, pageSize) {
      const { rows } = await execProc(db, PROC.lista, {
        ...filtroInputs(f),
        ...paginado(page, pageSize),
      });
      const parsed = rows.map((r) => parseRow(PROC.lista, filaProducto, r));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },

    async despacho(f, page, pageSize) {
      const { rows } = await execProc(db, PROC.despacho, {
        ...despachoInputs(f),
        ...paginado(page, pageSize),
      });
      const parsed = rows.map((r) => parseRow(PROC.despacho, filaDespacho, r));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },

    async asignar(f, d) {
      const { output } = await execProc(
        db,
        PROC.asignar,
        {
          ...filtroInputs(f),
          AsignaFechaIngresoRNVM: { type: sql.Bit, value: d.fechaIngresoRnvm },
          AsignaFechaAnotacion: { type: sql.Bit, value: d.fechaAnotacion },
          AsignaFolio: { type: sql.Bit, value: d.asignaFolio },
          Folio: { type: ID, value: d.folio },
          AsignaOficina: { type: sql.Bit, value: d.asignaOficina },
          Oficina: { type: sql.VarChar(50), value: d.oficina },
          EstadoAsignacion: { type: ID, value: d.estado },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          CorrelativoEntrega: { type: sql.Int, value: d.correlativoEntrega },
          ClaveCorreo: { type: sql.VarChar(50), value: d.claveCorreo },
          AnoFiltro: { type: sql.Int, value: d.anoFiltro },
          AsignaOrigen: { type: sql.VarChar(50), value: d.origen },
          Observaciones: { type: sql.VarChar(500), value: d.observaciones },
          EnviarRegistro: { type: sql.Bit, value: d.enviarRegistro },
          AsignaSLA: { type: sql.VarChar(10), value: d.sla },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.asignar, status, output).Status;
    },

    async eliminar(clienteId, ids) {
      const { output } = await execProc(
        db,
        PROC.eliminar,
        {
          ClienteID: { type: ID, value: clienteId },
          MaestroIDs: { type: sql.VarChar(8000), value: ids.join(',') },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.eliminar, status, output).Status;
    },

    async estados() {
      const { rows } = await execProc(db, PROC.estados, {});
      return rows
        .map((r) => parseRow(PROC.estados, estado, r))
        .map((e) => ({ id: e.EstadoID, nombre: (e.Estado ?? '').trim() }));
    },

    async datosCliente(clienteId) {
      const { rows } = await execProc(db, PROC.cliente, {
        ClienteID: { type: ID, value: clienteId },
      });
      if (rows.length === 0) return null;
      const c = parseRow(PROC.cliente, datosCliente, rows[0]);
      return { rut: (c.RutCliente ?? '').trim(), nombre: (c.Cliente ?? '').trim() };
    },

    async etiquetas(clienteId, producto, correlativo, ano) {
      const { rows } = await execProc(db, PROC.etiquetas, {
        ClienteID: { type: ID, value: clienteId },
        TipoSolicitudID: { type: sql.VarChar(1), value: producto },
        CorelativoEntrega: { type: sql.Int, value: correlativo },
        AnoCorrelativo: { type: sql.Int, value: ano },
      });
      return rows.map((r) => parseRow(PROC.etiquetas, etiqueta, r));
    },
  };
}
