import type { ColumnaExcel } from '../../shared/excel.js';
import { ppuConDigito } from '../../shared/ppu.js';
import type {
  CampoProducto,
  Etiqueta,
  FilaDespacho,
  FilaProducto,
  Valor,
} from './productos.repository.js';

/*
 * Columns of lstProductos.asp (screen), lstProductosExcel.asp, lstArchivoPrettExcel.asp and
 * EtiquetasExcel.asp, per product and in the order of the ASP. Titles are exactly the ASP ones,
 * per product (CLAUDE.md §10.1): do not normalize them. Exceptions, documented in
 * docs/modulos/productos.md: "N°" where the ASP page rendered "Nó" (&oacute; instead of a degree
 * sign) and the fixes to ASP programming errors (undefined constant, first row instead of each row).
 */

/** Data a layout needs besides the row. */
export interface Contexto {
  /** RUT of the active client (Session("RutCliente") in the ASP). */
  rutCliente: string;
}

// --- Formatting, as VBScript printed the values -------------------------------------------

const dos = (n: number) => String(n).padStart(2, '0');

/** dd/mm/aaaa, plus the time when it is not midnight (VBScript's default date output). */
export function fecha(valor: Valor): string {
  if (!(valor instanceof Date)) return texto(valor);
  const dia = `${dos(valor.getUTCDate())}/${dos(valor.getUTCMonth() + 1)}/${String(valor.getUTCFullYear())}`;
  const h = valor.getUTCHours();
  const m = valor.getUTCMinutes();
  const s = valor.getUTCSeconds();
  return h || m || s ? `${dia} ${dos(h)}:${dos(m)}:${dos(s)}` : dia;
}

export function texto(valor: Valor): string {
  if (valor === null) return '';
  if (valor instanceof Date) return fecha(valor);
  return String(valor).trim();
}

/** FormatNumber with Chilean separators ("1.234,50"); empty counts as 0, as chkEmpty(x, 0). */
export function miles(valor: Valor, decimales: number): string {
  const n = typeof valor === 'number' ? valor : Number(valor ?? 0);
  return (Number.isFinite(n) ? n : 0).toLocaleString('es-CL', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

const numero = (valor: Valor): number | null => {
  if (valor === null || valor === '') return null;
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
};

const verdadero = (valor: Valor): boolean =>
  valor === true ||
  valor === 1 ||
  valor === '1' ||
  (typeof valor === 'string' && valor.toLowerCase() === 'true');

const siNo = (valor: Valor) => (verdadero(valor) ? 'SI' : 'NO');
const ppu = (valor: Valor) => ppuConDigito(texto(valor).toUpperCase());

/** Expected PDF name (name only, CLAUDE.md §10.1); empty when the key is empty. */
const pdf = (prefijo: string, valor: Valor) => {
  const clave = texto(valor).replace(/ /g, '');
  return clave === '' ? '' : `${prefijo}${clave}.pdf`;
};

// --- Screen columns ---------------------------------------------------------------------------

export interface ColumnaPantalla<T = FilaProducto> {
  titulo: string;
  /** How the column is shown: plain text, a right-aligned amount or a PDF file name. */
  tipo?: 'monto' | 'pdf';
  /** The cell opens the product form of the row, as the links of the ASP. */
  abreFormulario?: true;
  valor: (fila: T, ctx: Contexto) => string;
}

type Columna = ColumnaPantalla;

const col = (titulo: string, campo: CampoProducto): Columna => ({
  titulo,
  valor: (f) => texto(f[campo]),
});
const colFecha = (titulo: string, campo: CampoProducto): Columna => ({
  titulo,
  valor: (f) => fecha(f[campo]),
});
const colMonto = (
  titulo: string,
  campo: CampoProducto,
  decimales: number,
  prefijo = '',
): Columna => ({
  titulo,
  tipo: 'monto',
  valor: (f) => `${prefijo}${miles(f[campo], decimales)}`,
});
const colPdf = (titulo: string, prefijo: string, campo: CampoProducto = 'PPU'): Columna => ({
  titulo,
  tipo: 'pdf',
  valor: (f) => pdf(prefijo, f[campo]),
});
const colSiNo = (titulo: string, campo: CampoProducto): Columna => ({
  titulo,
  valor: (f) => siNo(f[campo]),
});

const P = {
  origen: col('Origen', 'Origen'),
  recepcion: colFecha('Fecha Recepción Banco', 'FechaRecepcionBanco'),
  tipo: col('Tipo Producto', 'TipoSolicitud'),
  operacion: { ...col('Nro.Operación', 'NroOperacion'), abreFormulario: true } satisfies Columna,
  ppu: { titulo: 'PPU', abreFormulario: true, valor: (f) => ppu(f.PPU) } satisfies Columna,
  estado: col('Estado RNVM', 'Estado'),
  folio: col('Folio', 'Folio'),
  nroSolicitud: col('Nro.Solicitud', 'NroSolicitudRNVM'),
  fechaSolicitud: colFecha('Fecha Solicitud', 'FechaSolicitudRNVM'),
  oficina: col('Oficina', 'Oficina'),
  ingresoRnvm: colFecha('Fecha Ingreso RNVM', 'FechaIngresoRNVM'),
  anotacion: colFecha('Fecha Anotación', 'FechaAnotacion'),
  fechaDigitado: colFecha('Fecha Digitado', 'FechaDigitado'),
  observaciones: col('Observaciones', 'Observaciones'),
  material: col('N°Material/Bien', 'Material'),
  pdfs: [
    colPdf('PDF', ''),
    colPdf('Pdf 1a.', 'P'),
    colPdf('Pdf MT.', 'M'),
    colPdf('Pdf Tr.', 'T'),
    colPdf('Pdf Al.', 'A'),
  ],
  adquirente: [
    col('Rut Adquirente', 'RutAdquirente'),
    col('Nombre/Razón Soc.Adquirente', 'NombreRazonSocialAdquirente'),
    {
      titulo: 'Domicilio Adquirente',
      valor: (f) => `${texto(f.DireccionAdquirente)} ${texto(f.NumeroDireccionAdquirente)}`.trim(),
    },
    col('Complemento Adquirente', 'ComplementoDireccionAdquirente'),
    col('Comuna', 'ComunaAdquirente'),
    col('Ciudad', 'CiudadAdquirente'),
  ] satisfies Columna[],
  vehiculo: [
    col('Tipo Vehiculo', 'TipoVehiculo'),
    col('Marca', 'Marca'),
    col('Color', 'Color'),
    col('Modelo', 'Modelo'),
    col('Año Fabricación', 'AnoFabricacion'),
    col('Nro.Motor', 'NroMotor'),
    col('Nro.Chasis', 'NroChasis'),
    col('Nro.Serie', 'NroSerieVIN'),
    col('Nro.VIN', 'NroVIN'),
  ],
  meroTenedor: [
    col('Rut Propietario Actual', 'RutPropietarioActual'),
    col('Nombre/Razón Soc.PropietarioActual', 'NombreRazonSocialPropietarioActual'),
    col('Rut Mero Tenedor', 'RutMeroTenedor'),
    col('Nombre/Razón Soc.Mero Tenedor', 'NombreRazonSocialMeroTenedor'),
    col('Titulo Mera Tenencia', 'TituloMeraTenencia'),
    col('Calidad Mero Tenedor', 'CalidadMeroTenedor'),
    col('Tipo Documento', 'TipoDocumento'),
    col('Naturaleza Documento', 'NaturalezaAdquisicion'),
    col('Nro.Documento', 'NroDocumento'),
    colFecha('Fecha Documento', 'FechaDocumento'),
    col('Lugar Documento', 'LugarDocumento'),
    col('Autorizante Documento', 'AutorizanteDocumento'),
    col('Tribunal', 'Tribunal'),
    col('Año Causa', 'AnoCausa'),
    col('Rut Solicitante', 'RutSolicitante'),
    col('Teléfono Solicitante', 'TelefonoSolicitante'),
  ],
  despacho: [
    col('Codigo Despacho Correo', 'CodigoDespachoCorreo'),
    col('Contacto', 'Contacto'),
    col('Teléfono Contacto', 'TelefonoContacto'),
    colPdf('Pdf Despacho Correo', '', 'CodigoDespachoCorreo'),
  ],
} as const;

/** Transferencia adds " A BANCO" when the buyer is the client itself, else " A CLIENTE". */
const tipoTransferencia: Columna = {
  titulo: 'Tipo Producto',
  valor: (f, ctx) => {
    const tipo = texto(f.TipoSolicitud);
    if (texto(f.TipoSolicitudID) !== 'T') return tipo;
    const aBanco = texto(f.RutAdquirente).toUpperCase() === ctx.rutCliente.trim().toUpperCase();
    return `${tipo}${aBanco ? ' A BANCO' : ' A CLIENTE'}`;
  },
};

const OBSERVACION_ENTREGA: Record<string, string> = {
  '1': 'Alzamiento',
  '2': 'Corrección',
  '3': 'Reingreso',
};

/** Layouts of the screen. "Todos" uses Transferencia, as the ASP. */
export const PANTALLA: Record<'T' | 'P' | 'M' | 'R' | 'A' | 'D', readonly Columna[]> = {
  T: [
    P.origen,
    P.recepcion,
    tipoTransferencia,
    P.operacion,
    { titulo: 'Estado Alzamiento', valor: (f) => texto(f.EstadoAlzamiento).toUpperCase() },
    P.ppu,
    P.estado,
    P.folio,
    P.nroSolicitud,
    P.oficina,
    P.ingresoRnvm,
    col('Nro.Factura', 'NroFactura'),
    colFecha('Fecha Factura', 'FechaDocumento'),
    col('Avaluo Fiscal', 'AvaluoFiscal'),
    col('Derecho Municipal', 'DerechoMunicipal'),
    col('Rut Propietario Actual', 'RutPropietarioActual'),
    col('Nombre/Razón Soc.PropietarioActual', 'NombreRazonSocialPropietarioActual'),
    ...P.adquirente,
    ...P.vehiculo,
    col('Clave Correo', 'ClaveCorreo'),
    { ...P.pdfs[0], titulo: 'Pdf' },
    ...P.pdfs.slice(1),
    colFecha('CAV. 20 Dias', 'FechaAlerta'),
    col('Nro.Entrega Formulario y TXT', 'CorrelativoEntrega'),
    P.fechaDigitado,
    P.observaciones,
    colMonto('Valor Tramita', 'ValorTramita', 2),
    colMonto('Valor Notaria', 'ValorNotaria', 0, '$ '),
    colMonto('Valor Transferencia', 'ValorTransferencia', 0, '$ '),
    colMonto('Valor CAV', 'ValorCAV', 0, '$ '),
    colMonto('Alzamiento', 'ValorAlzamientoTransferencia', 0, '$ '),
    colMonto('Valor DespachoCorreo', 'ValorDespachoCorreo', 2),
    ...P.despacho,
  ],
  P: [
    P.recepcion,
    P.tipo,
    colFecha('Vcto.Ct.L.', 'VctoCtoL'),
    P.operacion,
    col('Nro.Operación M.T.', 'NroOperacionMT'),
    col('Estado M.T.', 'EstadoMT'),
    P.ppu,
    P.estado,
    P.folio,
    P.nroSolicitud,
    P.fechaSolicitud,
    P.oficina,
    P.ingresoRnvm,
    { ...col('Nro.Factura', 'NroFactura'), abreFormulario: true },
    col('Rut Factura', 'RutEmisorDocumento'),
    colFecha('Fecha Factura', 'FechaDocumento'),
    col('Lugar Factura', 'LugarDocumento'),
    ...P.adquirente,
    ...P.vehiculo,
    col('Puertas', 'NroPuertas'),
    col('Asientos', 'NroAsientos'),
    col('Carga', 'Carga'),
    col('Unidad de Carga', 'UnidadCarga'),
    col('PBV', 'PesoBruto'),
    col('Unidad de Peso', 'UnidadPeso'),
    col('Tracción', 'Traccion'),
    col('Potencia de Motor', 'PotenciaMotor'),
    col('Unidad Potencia', 'UnidadPotencia'),
    col('Carroceria', 'Carroceria'),
    col('Otra Carroceria', 'OtraCarroceria'),
    col('Nro.y Disposición Ejes', 'NroEjesDisponibles'),
    ...P.pdfs,
    // The ASP printed MaestroID here (misspelled constant); the title names the delivery number.
    col('Nro.Entrega', 'CorrelativoEntrega'),
    P.fechaDigitado,
    colMonto('Valor Notaria', 'ValorNotaria', 0),
    { titulo: 'TAG', valor: (f) => (verdadero(f.TieneTAG) ? 'SI' : '') },
    colFecha('Fecha Ingreso TAG', 'FechaIngresoTag'),
    ...P.despacho,
  ],
  M: [
    P.origen,
    P.recepcion,
    P.tipo,
    P.operacion,
    col('Estado Primera', 'EstadoPrimera'),
    P.ppu,
    P.estado,
    P.anotacion,
    P.folio,
    P.oficina,
    P.ingresoRnvm,
    ...P.meroTenedor,
    ...P.pdfs,
    colPdf('PDF.MT Cto.', 'M', 'NroOperacion'),
    col('Nro Entrega Formulario y TXT', 'CorrelativoEntrega'),
    P.fechaDigitado,
    P.observaciones,
  ],
  R: [
    colFecha('Fecha Carga', 'FechaCargaLimbo'),
    P.tipo,
    P.operacion,
    P.material,
    P.ppu,
    P.folio,
    col('N°Solicitud Reingreso', 'NroSolicitudRNVM'),
    colFecha('Fecha Solicitud Reingreso', 'FechaIngresoRNVM'),
    col('Oficina Reingreso', 'Oficina'),
    col('Estado Solicitud Reingreso', 'Estado'),
    colFecha('Fecha Solicitud a banco', 'FechaSolicitudBanco'),
    // The ASP showed the first row's date on every row.
    colFecha('CAV. 15 Dias', 'FechaAlerta'),
    colPdf('PDF', 'R'),
  ],
  A: [
    // As the ASP: this title shows the bank reception date and "Fecha Recepción Banco" the RNVM one.
    colFecha('Fecha Ingreso RNVM', 'FechaRecepcionBanco'),
    P.tipo,
    P.operacion,
    col('Origen/Bien', 'Material'),
    P.ppu,
    P.estado,
    P.folio,
    col('N°Solicitud', 'NroSolicitudRNVM'),
    P.fechaSolicitud,
    P.oficina,
    colFecha('Fecha Recepción Banco', 'FechaIngresoRNVM'),
    {
      titulo: 'Observacion Entrega',
      valor: (f) => OBSERVACION_ENTREGA[texto(f.ObservacionID)] ?? '',
    },
    P.observaciones,
    colSiNo('Inscripción Original', 'TieneInscripcionOriginal'),
    colSiNo('Anotación Mera Tenencia', 'AnotacionMeraTenencia'),
    // These four took the first row in the ASP; here each row shows its own value.
    colSiNo('Anotación Prohibiciones', 'AnotacionProhibiciones'),
    colSiNo('Declaración Jurada', 'DeclaracionJurada'),
    colSiNo('Mandato Cia.Seguros', 'MandatoCiaSeguro'),
    colSiNo('Copia Contrato Leasing', 'CopiaContratoLeasing'),
    ...P.pdfs,
  ],
  D: [
    P.recepcion,
    P.tipo,
    P.operacion,
    P.material,
    P.origen,
    P.ppu,
    P.estado,
    P.anotacion,
    P.folio,
    P.oficina,
    P.ingresoRnvm,
    ...P.meroTenedor,
    P.pdfs[0],
    col('Nro Entrega Formulario y TXT', 'CorrelativoEntrega'),
    P.fechaDigitado,
    P.observaciones,
  ],
};

/** Despacho Correo layout (its own procedure). */
export const PANTALLA_DESPACHO: readonly ColumnaPantalla<FilaDespacho>[] = [
  { titulo: 'PPU', abreFormulario: true, valor: (f) => ppuConDigito(texto(f.PPU)) },
  { titulo: 'Rut Cliente', valor: (f) => texto(f.RutCliente) },
  { titulo: 'Nro.Operación', abreFormulario: true, valor: (f) => texto(f.NroOperacion) },
  { titulo: 'Tipo Producto', valor: (f) => texto(f.TipoSolicitud) || 'Documento' },
  { titulo: 'Fecha Recepción Banco', valor: (f) => fecha(f.FechaRecepcionBanco) },
  { titulo: 'Fecha Entrega', valor: (f) => texto(f.FechaEntregaCorreo) },
  { titulo: 'Código Despacho', valor: (f) => texto(f.CodigoDespachoCorreo) },
  { titulo: 'Código ChileExpress', valor: (f) => texto(f.ClaveCorreo) },
  { titulo: 'Estado Entrega', valor: (f) => texto(f.ObservacionCorreo) },
  { titulo: 'Observación Entrega', valor: (f) => texto(f.ObservacionDespachoCorreo) },
  { titulo: 'Pdf entrega', tipo: 'pdf', valor: (f) => pdf('', f.CodigoDespachoCorreo) },
  { titulo: 'Pdf Despacho Externo', tipo: 'pdf', valor: (f) => pdf('D', f.ClaveCorreo) },
  { titulo: 'Fecha Recepción Padron', valor: (f) => texto(f.FechaRecepcionPadron) },
];

// --- Excel (lstProductosExcel.asp) -------------------------------------------------------------

/** A row of the export with its position (the "#" column). */
export interface FilaExcel<T = FilaProducto> {
  numero: number;
  fila: T;
}

type Celda = string | number | null;
type ColumnaXls<T = FilaProducto> = ColumnaExcel<FilaExcel<T>>;

/** The ASP wrote almost every text in upper case and replaced line breaks. */
const limpio = (v: string) => v.replace(/\n/g, '').replace(/\r/g, ' ').toUpperCase();

const xls = (titulo: string, valor: (f: FilaProducto) => Celda, ancho = 16): ColumnaXls => ({
  titulo,
  ancho,
  valor: ({ fila }) => {
    const v = valor(fila);
    return typeof v === 'string' ? limpio(v) : v;
  },
});
const x = (titulo: string, campo: CampoProducto, ancho?: number) =>
  xls(titulo, (f) => texto(f[campo]), ancho);
const xFecha = (titulo: string, campo: CampoProducto) => xls(titulo, (f) => fecha(f[campo]), 12);
const xNum = (titulo: string, campo: CampoProducto, decimales: number): ColumnaXls => ({
  titulo,
  ancho: 14,
  formato: decimales === 2 ? '#,##0.00' : '#,##0',
  valor: ({ fila }) => numero(fila[campo]) ?? 0,
});
const xSiNo = (titulo: string, campo: CampoProducto) => xls(titulo, (f) => siNo(f[campo]), 8);

const NUM: ColumnaXls = { titulo: '#', ancho: 7, valor: ({ numero: n }) => n };
const INTERNO = x('INTERNO', 'MaestroID', 10);
// As the ASP: "AÑO FILTRO" shows AnoCorrelativo (its constant pointed one column before AnoFiltro).
const ANO_FILTRO = x('AÑO FILTRO', 'AnoCorrelativo', 8);
const PPU_X = xls('PPU', (f) => ppu(f.PPU), 10);

const X = {
  origen: x('ORIGEN', 'Origen'),
  tipo: x('TIPO PRODUCTO', 'TipoSolicitud', 22),
  operacion: x('NRO.OPERACIÓN', 'NroOperacion'),
  estado: x('ESTADO RNVM', 'Estado', 20),
  nroSolicitud: x('NRO.SOLICITUD', 'NroSolicitudRNVM'),
  fechaSolicitud: xFecha('FECHA SOLICITUD', 'FechaSolicitudRNVM'),
  oficina: x('OFICINA', 'Oficina'),
  ingresoRnvm: xFecha('FECHA INGRESO RNVM', 'FechaIngresoRNVM'),
  folio: x('FOLIO', 'Folio'),
  recepcion: xFecha('FECHA RECEPCIÓN BANCO', 'FechaRecepcionBanco'),
  adquirente: [
    x('RUT ADQUIRENTE', 'RutAdquirente'),
    x('NOMBRE/RAZÓN SOC.ADQUIRENTE', 'NombreRazonSocialAdquirente', 30),
    xls(
      'DOMICILIO ADQUIRENTE',
      (f) => `${texto(f.DireccionAdquirente)} ${texto(f.NumeroDireccionAdquirente)}`.trim(),
      30,
    ),
    x('COMPLEMENTO ADQUIRENTE', 'ComplementoDireccionAdquirente'),
    x('COMUNA', 'ComunaAdquirente'),
    x('CIUDAD', 'CiudadAdquirente'),
  ],
  vehiculo: [
    x('TIPO VEHICULO', 'TipoVehiculo'),
    x('MARCA', 'Marca'),
    x('COLOR', 'Color'),
    x('MODELO', 'Modelo', 22),
    x('AÑO FABRICACIÓN', 'AnoFabricacion', 8),
    x('NRO.MOTOR', 'NroMotor', 20),
    x('NRO.CHASIS', 'NroChasis', 20),
    x('NRO.SERIE', 'NroSerieVIN', 20),
    x('NRO.VIN', 'NroVIN', 20),
  ],
  meroTenedor: [
    x('RUT PROPIETARIO ACTUAL', 'RutPropietarioActual'),
    x('NOMBRE/RAZÓN SOC.PROPIETARIOACTUAL', 'NombreRazonSocialPropietarioActual', 30),
    x('RUT MERO TENEDOR', 'RutMeroTenedor'),
    x('NOMBRE/RAZÓN SOC.MERO TENEDOR', 'NombreRazonSocialMeroTenedor', 30),
    x('TITULO MERA TENENCIA', 'TituloMeraTenencia'),
    x('CALIDAD MERO TENEDOR', 'CalidadMeroTenedor'),
    x('TIPO DOCUMENTO', 'TipoDocumento'),
    x('NATURALEZA DOCUMENTO', 'NaturalezaAdquisicion'),
    x('NRO.DOCUMENTO', 'NroDocumento'),
    xFecha('FECHA DOCUMENTO', 'FechaDocumento'),
    x('LUGAR DOCUMENTO', 'LugarDocumento'),
    x('AUTORIZANTE DOCUMENTO', 'AutorizanteDocumento'),
    x('TRIBUNAL', 'Tribunal'),
    x('AÑO CAUSA', 'AnoCausa', 8),
    x('RUT SOLICITANTE', 'RutSolicitante'),
    x('TELÉFONO SOLICITANTE', 'TelefonoSolicitante'),
  ],
} as const;

/** "NRO.OPERACIÓN M.T.": the operation itself when Mera Tenencia is in process at Tramita. */
const operacionMt = xls('NRO.OPERACIÓN M.T.', (f) =>
  texto(f.EstadoMT).replace(/\n/g, '').trim() === 'PROCESO TRAMITA'
    ? texto(f.NroOperacion)
    : texto(f.NroOperacionMT),
);

export const EXCEL: Record<'T' | 'P' | 'M' | 'R' | 'A' | 'D', readonly ColumnaXls[]> = {
  T: [
    NUM,
    INTERNO,
    ANO_FILTRO,
    X.origen,
    X.tipo,
    X.operacion,
    x('ESTADO M.T.', 'EstadoMT'),
    PPU_X,
    X.estado,
    x('ESTADO ALZAMIENTO', 'EstadoAlzamiento'),
    X.nroSolicitud,
    X.fechaSolicitud,
    X.oficina,
    X.ingresoRnvm,
    X.folio,
    X.recepcion,
    x('NRO.FACTURA', 'NroFactura'),
    xFecha('FECHA FACTURA', 'FechaDocumento'),
    x('AVALUO FISCAL', 'AvaluoFiscal'),
    x('DERECHO MUNICIPAL', 'DerechoMunicipal'),
    x('RUT PROPIETARIO ACTUAL', 'RutPropietarioActual'),
    x('NOMBRE/RAZÓN SOC.PROPIETARIOACTUAL', 'NombreRazonSocialPropietarioActual', 30),
    ...X.adquirente,
    ...X.vehiculo,
    x('CLAVE CORREO', 'ClaveCorreo'),
    xFecha('CAV. 20 DIAS', 'FechaAlerta'),
    x('NRO.ENTREGA FORMULARIO Y TXT', 'CorrelativoEntrega'),
    x('FECHA ENTREGA', 'FechaEntregaCorreo', 12),
    xFecha('FECHA DIGITADO', 'FechaDigitado'),
    x('OBSERVACIONES', 'Observaciones', 30),
    xNum('VALOR TRAMITA', 'ValorTramita', 2),
    xNum('VALOR NOTARIA', 'ValorNotaria', 0),
    xNum('VALOR TRANSFERENCIA', 'ValorTransferencia', 0),
    xNum('VALOR CAV', 'ValorCAV', 0),
    // Empty when 0, as the ASP.
    {
      titulo: 'VALOR ALZAMIENTO',
      ancho: 14,
      formato: '#,##0',
      valor: ({ fila }) => {
        const n = numero(fila.ValorAlzamientoTransferencia);
        return n === 0 ? null : n;
      },
    },
    xNum('VALOR DESPACHO CORREO', 'ValorDespachoCorreo', 0),
    xNum('CORRELATIVO CARGA', 'CorrelativoCarga', 0),
    xNum('IMPUESTO TGR', 'ImpuestoTGR', 0),
    x('CODIGO DESPACHO CORREO', 'CodigoDespachoCorreo'),
    xSiNo('F88', 'F88'),
    x('VALOR F88', 'ValorF88'),
    x('FECHA ACEPTADO', 'FechaAceptado', 12),
    x('SLA', 'SLA', 8),
    x('FECHA RECEPCION', 'FechaRecepcionPlaca', 12),
  ],
  P: [
    NUM,
    INTERNO,
    xls('AÑO FILTRO', (f) => texto(f.AnoCorrelativo), 8),
    xls(
      'PLACA FÍSICA',
      (f) => {
        const ciudad = texto(f.CiudadCliente).toUpperCase();
        return ciudad !== 'SANTIAGO' && ciudad !== '' ? 'SI' : '';
      },
      8,
    ),
    X.tipo,
    xFecha('VCTO.CT.L.', 'VctoCtoL'),
    X.operacion,
    x('RUT CLIENTE', 'RutCliente'),
    x('RAZON SOCIAL CLIENTE', 'RazonSocialCliente', 30),
    operacionMt,
    x('ESTADO M.T.', 'EstadoMT'),
    PPU_X,
    X.estado,
    X.nroSolicitud,
    X.fechaSolicitud,
    X.oficina,
    X.ingresoRnvm,
    X.folio,
    X.recepcion,
    x('NRO.FACTURA', 'NroFactura'),
    x('RUT FACTURA', 'RutEmisorDocumento'),
    x('RAZON SOCIAL PROVEEDOR', 'RazonSocialProveedor', 30),
    xFecha('FECHA FACTURA', 'FechaDocumento'),
    x('LUGAR FACTURA', 'LugarDocumento'),
    ...X.adquirente,
    ...X.vehiculo,
    x('PUERTAS', 'NroPuertas', 8),
    x('ASIENTOS', 'NroAsientos', 8),
    x('CARGA', 'Carga', 8),
    x('UNIDAD DE CARGA', 'UnidadCarga'),
    x('PBV', 'PesoBruto', 8),
    x('UNIDAD DE PESO', 'UnidadPeso'),
    x('TRACCIÓN', 'Traccion'),
    x('POTENCIA DE MOTOR', 'PotenciaMotor'),
    x('UNIDAD POTENCIA', 'UnidadPotencia'),
    x('CARROCERIA', 'Carroceria'),
    x('OTRA CARROCERIA', 'OtraCarroceria'),
    x('NRO.Y DISPOSICIÓN EJES', 'NroEjesDisponibles'),
    x('NRO.ENTREGA', 'CorrelativoEntrega'),
    xFecha('FECHA DIGITADO', 'FechaDigitado'),
    x('OBSERVACIONES', 'Observaciones', 30),
    x('VALOR PRIMERA INSCRIPCION', 'ValorInscripcion'),
    x('VALOR TRAMITA', 'ValorTramita'),
    xNum('VALOR NOTARIA', 'ValorNotaria', 0),
    xSiNo('TAG', 'TieneTAG'),
    x('CODIGO DESPACHO CORREO', 'CodigoDespachoCorreo'),
    x('TELÉFONO CONTACTO', 'TelefonoContacto'),
    xSiNo('F88', 'F88'),
    x('VALOR F88', 'ValorF88'),
    // Same data as the ASP under these titles.
    xFecha('FECHA RECEPCION PLACA', 'FechaRecepcionPadron'),
    x('FECHA ENTREGA PLACAS', 'FechaEntregaCorreo', 12),
    xFecha('FECHA RECEPCION PADRON', 'FechaRecepcionPadron'),
    x('FECHA ENTREGA PADRON', 'FechaEntregaPadron', 12),
    xFecha('FECHA INGRESO TAG', 'FechaIngresoTag'),
    X.origen,
    x('RUT REP.LEGAL', 'RutRepresentanteLegal'),
    x('NOMBRE REP.LEGAL', 'NombreRepresentanteLegal', 30),
    x('DOMICILIO CLIENTE', 'DomicilioCliente', 30),
    x('NRO.DOMICILIO CLIENTE', 'NumDomicilioCliente', 10),
    x('COMPLEMENTO DIRECCION CLIENTE', 'ComplementoCliente'),
    x('COMUNA CLIENTE', 'ComunaCliente'),
    x('CIUDAD CLIENTE', 'CiudadCliente'),
    x('E-MAIL CONTACTO', 'EmailContacto', 24),
    x('EJECUTIVO', 'Ejecutivo'),
    x('SUCURSAL', 'Sucursal'),
    x('NRO VALIJA', 'NroValija'),
    x('FECHA ACEPTADO', 'FechaAceptado', 12),
    x('SLA', 'SLA', 8),
    x('FWECHA ENTREGA', 'FechaRecepcionPlaca', 12),
  ],
  M: [
    NUM,
    INTERNO,
    ANO_FILTRO,
    X.origen,
    // FechaCargaBanco, or the Origen when there is no date (as the ASP).
    xls('FECHA CARGA', (f) => fecha(f.FechaCargaBanco) || texto(f.Origen), 12),
    X.tipo,
    x('NRO.OP. 1RA.', 'NroOperacionPrimeraOP'),
    X.operacion,
    PPU_X,
    X.estado,
    x('NRO.SOLICITUD RNVM', 'NroSolicitudRNVM'),
    xFecha('FECHA SOLICITUD RNVM', 'FechaSolicitudRNVM'),
    xFecha('FECHA ANOTACIÓN', 'FechaAnotacion'),
    X.folio,
    X.oficina,
    X.ingresoRnvm,
    X.recepcion,
    ...X.meroTenedor,
    x('NRO ENTREGA FORMULARIO Y TXT', 'CorrelativoEntrega'),
    x('FECHA ENTREGA', 'FechaEntregaCorreo', 12),
    xFecha('FECHA DIGITADO', 'FechaDigitado'),
    x('OBSERVACIONES', 'Observaciones', 30),
    x('VALOR TRAMITA', 'ValorTramita'),
    xNum('VALOR NOTARIA', 'ValorNotaria', 0),
    x('VALOR ANOTACIÓN', 'ValorAnotacion'),
    x('NRO.DOCUMENTO PRIMERA', 'NroDocumentoPrimera'),
    x('NRO.BIENES', 'NroBienes', 8),
    // As the ASP: these two titles have their data swapped.
    x('ESTADO PRIMERA', 'EstadoAlzamiento'),
    x('ESTADO ALZAMIENTO', 'EstadoPrimera'),
    x('SLA', 'SLA', 8),
    x('FECHA ENTREGA', 'FechaRecepcionPlaca', 12),
  ],
  R: [
    NUM,
    INTERNO,
    ANO_FILTRO,
    X.tipo,
    X.operacion,
    x('N°MATERIAL/BIEN', 'Material'),
    PPU_X,
    x('N°SOLICITUD REINGRESO', 'NroSolicitudRNVM'),
    xFecha('FECHA SOLICITUD REINGRESO', 'FechaIngresoRNVM'),
    X.folio,
    x('OFICINA REINGRESO', 'Oficina'),
    x('ESTADO SOLICITUD REINGRESO', 'Estado', 20),
    xFecha('FECHA SOLICITUD A BANCO', 'FechaSolicitudBanco'),
    xFecha('CAV. 15 DIAS', 'FechaAlerta'),
    x('FECHA ACEPTADO', 'FechaAceptado', 12),
  ],
  A: [
    NUM,
    INTERNO,
    ANO_FILTRO,
    x('TIENE TRANSFERENCIA', 'NroOperacionTR'),
    xFecha('FECHA CARGA', 'FechaCargaBanco'),
    // The ASP wrote the Origen here without a title, shifting the following titles one column.
    X.origen,
    X.tipo,
    X.operacion,
    x('Origen/BIEN', 'Material'),
    PPU_X,
    x('N°SOLICITUD', 'NroSolicitudRNVM'),
    X.ingresoRnvm,
    X.folio,
    X.oficina,
    X.estado,
    xSiNo('INSCRIPCIÓN ORIGINAL', 'TieneInscripcionOriginal'),
    xSiNo('ANOTACIÓN MERA TENENCIA', 'AnotacionMeraTenencia'),
    xSiNo('ANOTACIÓN PROHIBICIONES', 'AnotacionProhibiciones'),
    xSiNo('DECLARACIÓN JURADA', 'DeclaracionJurada'),
    xSiNo('MANDATO CIA.SEGUROS', 'MandatoCiaSeguro'),
    x('OBSERVACIONES', 'Observaciones', 30),
    xSiNo('COPIA CONTRATO LEASING', 'CopiaContratoLeasing'),
    x('VALOR TRAMITA', 'ValorTramita'),
    xNum('VALOR NOTARIA', 'ValorNotaria', 0),
    x('VALOR ANOTACIÓN', 'ValorAnotacion'),
    x('FECHA ACEPTADO', 'FechaAceptado', 12),
  ],
  D: [
    NUM,
    INTERNO,
    ANO_FILTRO,
    X.recepcion,
    X.tipo,
    X.operacion,
    x('N°MATERIAL/BIEN', 'Material'),
    X.origen,
    PPU_X,
    X.estado,
    xFecha('FECHA ANOTACIÓN', 'FechaAnotacion'),
    X.folio,
    X.oficina,
    X.ingresoRnvm,
    ...X.meroTenedor,
    x('NRO ENTREGA FORMULARIO Y TXT', 'CorrelativoEntrega'),
    // The ASP wrote this date without a title, shifting the following titles one column.
    x('FECHA ENTREGA', 'FechaEntregaCorreo', 12),
    xFecha('FECHA DIGITADO', 'FechaDigitado'),
    x('Observaciones', 'Observaciones', 30),
  ],
};

const xd = (
  titulo: string,
  valor: (f: FilaDespacho) => Celda,
  ancho = 16,
): ColumnaXls<FilaDespacho> => ({
  titulo,
  ancho,
  valor: ({ fila }) => {
    const v = valor(fila);
    return typeof v === 'string' ? limpio(v) : v;
  },
});

/**
 * Despacho Correo export. The ASP read the placa / padrón dates at positions of the general list,
 * which in this procedure hold other data; those three columns go empty (only the delivery and
 * padrón reception dates exist here).
 */
export const EXCEL_DESPACHO: readonly ColumnaXls<FilaDespacho>[] = [
  { titulo: '#', ancho: 7, valor: ({ numero: n }) => n },
  xd('INTERNO', (f) => f.MaestroID, 10),
  xd('PPU', (f) => ppuConDigito(texto(f.PPU)), 10),
  xd('RUT CLIENTE', (f) => texto(f.RutCliente)),
  xd('NRO.OPERACIÓN', (f) => texto(f.NroOperacion)),
  xd('TIPO PRODUCTO', (f) => texto(f.TipoSolicitud) || 'Documento', 22),
  xd('FECHA RECEPCION BANCO', (f) => fecha(f.FechaRecepcionBanco), 12),
  xd('FECHA ENTREGA', (f) => texto(f.FechaEntregaCorreo), 12),
  xd('CODIGO DESPACHO', (f) => texto(f.CodigoDespachoCorreo)),
  xd('CODIGO CHILEEXPRESS', (f) => texto(f.ClaveCorreo)),
  xd('ESTADO ENTREGA', (f) => texto(f.ObservacionCorreo), 20),
  xd('OBSERVACIÓN ENTREGA', (f) => texto(f.ObservacionDespachoCorreo), 30),
  xd('FECHA RECEPCIÓN PLACA', () => null, 12),
  xd('FECHA ENTREGA PLACA', () => null, 12),
  xd('FECHA RECEPCIÓN PADRON', (f) => texto(f.FechaRecepcionPadron), 12),
  xd('FECHA ENTREGA PADRON', () => null, 12),
];

// --- PRETT (lstArchivoPrettExcel.asp) -----------------------------------------------------------

export interface FilaPrett {
  fila: FilaProducto;
  rutCliente: string;
}

const siNoMinus = (v: boolean) => (v ? 'Si' : 'No');
const rutSinDv = (rut: string) => (rut.includes('-') ? rut.slice(0, rut.indexOf('-')) : rut);
const esNumero = (s: string) => s !== '' && /^\s*\d+(\.\d+)?\s*$/.test(s);

/** Plate split as PRETT expects: numbers, letters and check digit. */
function placa(ppuValor: string) {
  const nuevo = esNumero(ppuValor.slice(2, 4));
  return {
    numero: nuevo ? ppuValor.slice(2, 6) : ppuValor.slice(4, 6),
    letras: nuevo ? ppuValor.slice(0, 2) : ppuValor.slice(0, 4),
  };
}

const pr = (
  titulo: string,
  valor: (f: FilaPrett) => Celda,
  ancho = 14,
): ColumnaExcel<FilaPrett> => ({
  titulo,
  ancho,
  valor,
});

export const EXCEL_PRETT: readonly ColumnaExcel<FilaPrett>[] = [
  pr('operacion', ({ fila }) => texto(fila.NroOperacion).toUpperCase()),
  pr('rut_cliente', ({ fila }) => rutSinDv(texto(fila.RutAdquirente))),
  pr('dv', ({ fila }) => texto(fila.RutAdquirente).slice(-1).replace('-', ''), 4),
  pr('direccion', ({ fila }) => texto(fila.DireccionAdquirente), 30),
  pr('comuna', ({ fila }) => texto(fila.ComunaAdquirente)),
  pr('ciudad', ({ fila }) => texto(fila.CiudadAdquirente)),
  pr('nombre', ({ fila }) => texto(fila.NombreRazonSocialAdquirente), 30),
  pr('cod_moneda_contrato', ({ fila }) => texto(fila.CodigoMoneda)),
  pr('valor_cuota_total', ({ fila }) => texto(fila.ValorCuota)),
  pr('iva', ({ fila }) => texto(fila.Iva)),
  pr('estado_operacion', ({ fila }) => texto(fila.EstadoOperacion)),
  pr('Descripcion del Bien', ({ fila }) => texto(fila.DescripcionBien), 30),
  pr('placa_numero', ({ fila }) => placa(texto(fila.PPU)).numero, 8),
  pr('placa_letras', ({ fila }) => placa(texto(fila.PPU)).letras, 8),
  pr('placa_digito', ({ fila }) => texto(fila.DVPPU), 6),
  pr('precio_venta', ({ fila }) => texto(fila.PrecioVenta)),
  pr('avaluo_fiscal', ({ fila }) => texto(fila.AvaluoFiscal)),
  pr('tasa %', () => '1,5%', 8),
  pr('derecho_municipal', ({ fila }) => texto(fila.DerechoMunicipal)),
  pr('notario', ({ fila }) => texto(fila.Notario), 24),
  pr('limitaciones', ({ fila }) => siNoMinus(verdadero(fila.Limitaciones)), 8),
  pr('zona_franca', ({ fila }) => siNoMinus(verdadero(fila.ZonaFranca)), 8),
  // As the ASP: an empty value counts as "Si" here.
  pr(
    'mera_tenencia',
    ({ fila }) => siNoMinus(fila.MeraTenencia === null || verdadero(fila.MeraTenencia)),
    8,
  ),
  pr('rechazo_primera', ({ fila }) => siNoMinus(verdadero(fila.RechazoPrimera)), 8),
  pr(
    'propietario_actual',
    ({ fila, rutCliente }) => texto(fila.PreTransRUTProActual) || rutCliente,
  ),
];

// --- Etiquetas (EtiquetasExcel.asp) ------------------------------------------------------------

const et = (
  titulo: string,
  valor: (f: Etiqueta) => string,
  ancho = 18,
): ColumnaExcel<Etiqueta> => ({
  titulo,
  ancho,
  valor: (f) => valor(f).toUpperCase(),
});

export const EXCEL_ETIQUETAS: readonly ColumnaExcel<Etiqueta>[] = [
  et('CLIENTE', (f) => texto(f.Nombre), 30),
  et('OPERACIÓN', (f) => texto(f.NroOperacion)),
  et('TIPO VEHICULO', (f) => texto(f.TipoVehiculo)),
  et('EJECUTIVO', (f) => texto(f.Ejecutivo)),
  et('SUCURSAL', (f) => texto(f.Sucursal)),
  et('PPU', (f) => ppuConDigito(texto(f.PPU).toUpperCase()), 10),
  et('DIRECCIÓN', (f) => texto(f.Direccion), 36),
  et('COMUNA', (f) => texto(f.Comuna)),
  et('REGION', (f) => texto(f.Ciudad)),
];
