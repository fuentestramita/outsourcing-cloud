import type { PantallaDigitacion } from '../digitacion/use-registro-digitacion';
import type { ItemEntrega } from './schemas';

export type ProductoEntrega =
  'primera-inscripcion' | 'transferencia' | 'transferencia-banco' | 'reingreso';

type ClaveMonto =
  | 'valorInscripcion'
  | 'valorTramita'
  | 'valorNotaria'
  | 'valorTransferencia'
  | 'valorCav'
  | 'valorAlzamiento'
  | 'valorDespachoCorreo'
  | 'valorTag';

/** A column of the list and of the sheet, with the title of the ASP page. */
export type ColumnaEntrega =
  | {
      tipo: 'texto';
      clave: Exclude<keyof ItemEntrega, ClaveMonto | 'id' | 'tag' | 'solicitudBanco'>;
      titulo: string;
    }
  | { tipo: 'siNo'; clave: 'tag' | 'solicitudBanco'; titulo: string }
  /** Amount; `decimales` is how the ASP formats its page and final totals. */
  | { tipo: 'monto'; clave: ClaveMonto; titulo: string; decimales: 0 | 2 };

export interface ConfigEntrega {
  /** Menu label, used as the screen title. */
  titulo: string;
  /** Second line of the sheet title ("Entrega Documentos <producto>"). */
  tituloHoja: string;
  /** Form code printed on the sheet. */
  codigoHoja: string;
  /** Rows per printed page (cnsMaxLine of the ASP page). */
  filasPorPagina: number;
  pantalla: PantallaDigitacion;
  columnas: readonly ColumnaEntrega[];
  /** Amounts added in the bold total under Observaciones, and its decimals; none without totals. */
  sumaDestacada: { claves: readonly ClaveMonto[]; decimales: 0 | 2 } | null;
}

const columnasTransferencia: readonly ColumnaEntrega[] = [
  { tipo: 'texto', clave: 'ppu', titulo: 'PATENTE' },
  { tipo: 'texto', clave: 'nroOperacion', titulo: 'Nº OPER.' },
  { tipo: 'texto', clave: 'nroFactura', titulo: 'Nº. FAC.' },
  { tipo: 'texto', clave: 'nroSolicitud', titulo: 'Nº SOLTD.' },
  { tipo: 'texto', clave: 'fechaRecepcion', titulo: 'FECHA RECEPCIÓN' },
  { tipo: 'monto', clave: 'valorNotaria', titulo: 'VALOR NOTARIA', decimales: 0 },
  { tipo: 'monto', clave: 'valorTransferencia', titulo: 'VALOR TRANSFERENCIA', decimales: 0 },
  { tipo: 'monto', clave: 'valorAlzamiento', titulo: 'VALOR ALZAMIENTO', decimales: 0 },
  { tipo: 'monto', clave: 'valorDespachoCorreo', titulo: 'DESPACHO CORREO', decimales: 0 },
  { tipo: 'monto', clave: 'valorCav', titulo: 'VALOR CAV', decimales: 0 },
  { tipo: 'monto', clave: 'valorTramita', titulo: 'VALOR SERVICIO', decimales: 2 },
  { tipo: 'texto', clave: 'observaciones', titulo: 'OBSERVACIONES' },
];

const sumaTransferencia = {
  claves: ['valorNotaria', 'valorTransferencia', 'valorAlzamiento', 'valorCav'],
  decimales: 0,
} as const;

/** The four pages of ENTREGAS in home.asp; columns and titles as each ASP page (CLAUDE.md §10.1). */
export const ENTREGAS: Readonly<Record<ProductoEntrega, ConfigEntrega>> = {
  // vwListadoEntrega.asp
  'primera-inscripcion': {
    titulo: 'Entrega Primera Inscripción',
    tituloHoja: 'Primera Inscripción',
    codigoHoja: 'TRM-RG 21',
    filasPorPagina: 20,
    pantalla: 'entregaPrimeraInscripcion',
    columnas: [
      { tipo: 'texto', clave: 'ppu', titulo: 'PATENTE' },
      { tipo: 'texto', clave: 'nroPlacas', titulo: 'CANT.' },
      { tipo: 'texto', clave: 'nroOperacion', titulo: 'Nº OPER.' },
      { tipo: 'siNo', clave: 'tag', titulo: 'TAG' },
      { tipo: 'texto', clave: 'nroFactura', titulo: 'Nº. FAC.' },
      { tipo: 'texto', clave: 'nroSolicitud', titulo: 'Nº SOL.' },
      { tipo: 'texto', clave: 'fechaRecepcion', titulo: 'FECHA RECEPCIÓN' },
      { tipo: 'monto', clave: 'valorInscripcion', titulo: 'VALOR PRIMERA', decimales: 0 },
      { tipo: 'monto', clave: 'valorNotaria', titulo: 'VALOR NOTARIA', decimales: 0 },
      { tipo: 'monto', clave: 'valorTramita', titulo: 'VALOR SERVICIO', decimales: 2 },
      { tipo: 'monto', clave: 'valorTag', titulo: 'Valor Serv.TAG', decimales: 2 },
      { tipo: 'monto', clave: 'valorDespachoCorreo', titulo: 'DESPACHO CORREO', decimales: 2 },
      { tipo: 'texto', clave: 'observaciones', titulo: 'OBSERVACIONES' },
    ],
    sumaDestacada: { claves: ['valorInscripcion', 'valorNotaria'], decimales: 2 },
  },
  // vwListadoEntregaTR.asp
  transferencia: {
    titulo: 'Entrega Transferencia Cliente',
    tituloHoja: 'Transferencia',
    codigoHoja: 'TRM-RG 21',
    filasPorPagina: 20,
    pantalla: 'entregaTransferencia',
    columnas: columnasTransferencia,
    sumaDestacada: sumaTransferencia,
  },
  // vwListadoEntregaTRBco.asp
  'transferencia-banco': {
    titulo: 'Entrega Transferencia Banco',
    tituloHoja: 'Transferencia Banco',
    codigoHoja: 'TRM-RG 21',
    filasPorPagina: 20,
    pantalla: 'entregaTransferenciaBanco',
    columnas: columnasTransferencia,
    sumaDestacada: sumaTransferencia,
  },
  // vwListadoEntregaRI.asp
  reingreso: {
    titulo: 'Entrega Reingreso',
    tituloHoja: 'Reingresos',
    codigoHoja: 'TRM-RG 27',
    filasPorPagina: 35,
    pantalla: 'entregaReingreso',
    columnas: [
      { tipo: 'texto', clave: 'ppu', titulo: 'PATENTE' },
      { tipo: 'texto', clave: 'nroOperacion', titulo: 'Nº OPER.' },
      { tipo: 'siNo', clave: 'solicitudBanco', titulo: 'SOL.DOCS.BANCO' },
      { tipo: 'texto', clave: 'nroSolicitud', titulo: 'Nº SOLTD.' },
      { tipo: 'texto', clave: 'fechaRecepcion', titulo: 'FECHA RECEPCIÓN' },
      { tipo: 'texto', clave: 'observaciones', titulo: 'OBSERVACIONES' },
    ],
    sumaDestacada: null,
  },
};

export const productosEntrega = Object.keys(ENTREGAS) as ProductoEntrega[];

export const esProductoEntrega = (valor: string | undefined): valor is ProductoEntrega =>
  valor !== undefined && valor in ENTREGAS;

export const rutaEntrega = (producto: ProductoEntrega) => `/entregas/${producto}`;

export const rutaHoja = (producto: ProductoEntrega, ano: number, correlativo: number) =>
  `/entregas/${producto}/imprimir/${String(ano)}/${String(correlativo)}`;

// A row value as the ASP writes it (the number as is, with decimal comma).
const valorFila = new Intl.NumberFormat('es-CL', { useGrouping: false, maximumFractionDigits: 3 });

/** The text of a cell of the list or the sheet. */
export function textoCelda(columna: ColumnaEntrega, item: ItemEntrega): string {
  if (columna.tipo === 'siNo') return item[columna.clave] ? 'SI' : 'NO';
  if (columna.tipo === 'monto') return valorFila.format(item[columna.clave]);
  return item[columna.clave];
}

/** A total as FormatNumber(valor, decimales) of the ASP: "27.540", "0,30". */
export const formatoTotal = (valor: number, decimales: 0 | 2) =>
  new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor);

/** Correlativo as the sheet prints it (strSpacePre(valor, '0', 4)): "0046". */
export const correlativoHoja = (correlativo: number) => String(correlativo).padStart(4, '0');
