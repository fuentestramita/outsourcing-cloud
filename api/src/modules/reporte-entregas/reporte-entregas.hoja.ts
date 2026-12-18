import { ppuConDigito } from '../../shared/ppu.js';
import type { HojaRow } from './reporte-entregas.repository.js';
import type { ProductoEntrega } from './reporte-entregas.schemas.js';

type ClaveMonto =
  | 'ValorInscripcion'
  | 'ValorNotaria'
  | 'ValorTramita'
  | 'ValorTag'
  | 'ValordespachoCorreo'
  | 'ValorTransferencia'
  | 'ValorAlzamientoTransferencia'
  | 'ValorCAV';

/** A column of the sheet; `decimales` is how the ASP formats the totals of an amount. */
type Columna =
  | { titulo: string; ancho: number; texto: (f: HojaRow) => string }
  | { titulo: string; ancho: number; monto: ClaveMonto; decimales: 0 | 2 };

interface ConfigHoja {
  titulo: string;
  /** Rows per page (cnsMaxLine) of the Word page and of the page "Imprimir" opens. */
  filasWord: number;
  filasImprimir: number;
  horizontal: boolean;
  columnas: readonly Columna[];
  /** Amounts added in bold under Observaciones. */
  suma: readonly ClaveMonto[];
}

const tx = (v: string | null | undefined) => v?.trim() ?? '';
const num = (v: number | null) => (v === null ? '' : String(v));

const nroOperacion = (f: HojaRow) => tx(f.NroOperacion);
const nroFactura = (f: HojaRow) => num(f.NroFactura);
const nroSolicitud = (f: HojaRow) => num(f.NroSolicitud);
const fecha = (f: HojaRow) => tx(f.Fecha);

/** Titles, order, decimals and rows per page as each ASP page. `ancho` is relative. */
const HOJAS: Readonly<Record<ProductoEntrega, ConfigHoja>> = {
  // vwLEntregaWord.asp
  P: {
    titulo: 'Primera Inscripción',
    filasWord: 20,
    filasImprimir: 20,
    horizontal: true,
    columnas: [
      { titulo: 'PATENTE', ancho: 8, texto: (f) => tx(f.PPU) },
      { titulo: 'CANT.', ancho: 5, texto: (f) => num(f.NroPlacas) },
      { titulo: 'Nº OPER.', ancho: 10, texto: nroOperacion },
      { titulo: 'Nº. FAC.', ancho: 8, texto: nroFactura },
      { titulo: 'Nº SOL.', ancho: 8, texto: nroSolicitud },
      { titulo: 'FECHA', ancho: 8, texto: fecha },
      { titulo: 'VALOR PRIMERA', ancho: 8, monto: 'ValorInscripcion', decimales: 0 },
      { titulo: 'VALOR NOTARIA', ancho: 8, monto: 'ValorNotaria', decimales: 0 },
      { titulo: 'VALOR SERVICIO', ancho: 8, monto: 'ValorTramita', decimales: 2 },
      { titulo: 'Valor Serv.TAG', ancho: 8, monto: 'ValorTag', decimales: 2 },
      { titulo: 'DESPACHO CORREO', ancho: 9, monto: 'ValordespachoCorreo', decimales: 2 },
      { titulo: 'OBSERVACIONES', ancho: 16, texto: (f) => tx(f.Observacion) },
    ],
    suma: [],
  },
  // vwLEntregaTRWord.asp and vwLEntregaTR.asp: the same page with 20 and 10 rows.
  T: {
    titulo: 'Transferencia',
    filasWord: 20,
    filasImprimir: 10,
    horizontal: true,
    columnas: [
      { titulo: 'PATENTE', ancho: 8, texto: (f) => ppuConDigito(tx(f.PPU)) },
      { titulo: 'Nº OPER.', ancho: 10, texto: nroOperacion },
      { titulo: 'Nº. FAC.', ancho: 8, texto: nroFactura },
      { titulo: 'Nº SOLTD.', ancho: 8, texto: nroSolicitud },
      { titulo: 'FECHA', ancho: 8, texto: fecha },
      { titulo: 'VALOR NOTARIA', ancho: 8, monto: 'ValorNotaria', decimales: 0 },
      { titulo: 'VALOR TRANSFERENCIA', ancho: 12, monto: 'ValorTransferencia', decimales: 0 },
      {
        titulo: 'VALOR ALZAMIENTO',
        ancho: 10,
        monto: 'ValorAlzamientoTransferencia',
        decimales: 0,
      },
      { titulo: 'DESPACHO CORREO', ancho: 9, monto: 'ValordespachoCorreo', decimales: 0 },
      { titulo: 'VALOR CAV', ancho: 7, monto: 'ValorCAV', decimales: 0 },
      { titulo: 'VALOR SERVICIO', ancho: 8, monto: 'ValorTramita', decimales: 2 },
      { titulo: 'OBSERVACIONES', ancho: 12, texto: () => 'Transferencia' },
    ],
    suma: ['ValorNotaria', 'ValorTransferencia', 'ValorAlzamientoTransferencia', 'ValorCAV'],
  },
  // vwListadoEntregaRIWord.asp (lstReporteEntrega.asp linked it with another name: broken there).
  R: {
    titulo: 'Reingresos',
    filasWord: 35,
    filasImprimir: 35,
    horizontal: false,
    columnas: [
      { titulo: 'PATENTE', ancho: 10, texto: (f) => tx(f.PPU) },
      { titulo: 'Nº OPER.', ancho: 14, texto: nroOperacion },
      { titulo: 'SOL.DOCS.BANCO', ancho: 14, texto: (f) => (f.SolicitudBanco ? 'SI' : 'NO') },
      { titulo: 'Nº SOLTD.', ancho: 12, texto: nroSolicitud },
      { titulo: 'FECHA', ancho: 12, texto: fecha },
      { titulo: 'OBSERVACIONES', ancho: 20, texto: () => 'Reingreso' },
    ],
    suma: [],
  },
};

/** "Total Página" / "Total Final": one cell per column from the first amount on. */
export interface TotalHoja {
  etiqueta: string;
  celdas: string[];
}

/** The sheet ready to draw: the print page and the Word file show the same one. */
export interface HojaEntrega {
  titulo: string;
  /** "<N° de entrega>-<año>" */
  numero: string;
  cliente: string;
  /** Issue date, dd/mm/aaaa. */
  fecha: string;
  observaciones: string;
  horizontal: boolean;
  /** "#" first. */
  columnas: { titulo: string; ancho: number }[];
  /** Pages with their rows, completed with numbered blank rows as the ASP did. */
  paginas: { filas: string[][]; totales: TotalHoja[] }[];
}

// A row value as the ASP writes it (the number as is, with decimal comma).
const valorFila = new Intl.NumberFormat('es-CL', { useGrouping: false, maximumFractionDigits: 3 });

/** FormatNumber(valor, decimales) of the ASP. */
const formatoTotal = (valor: number, decimales: 0 | 2) =>
  new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor);

const sumar = (filas: readonly HojaRow[], clave: ClaveMonto) =>
  filas.reduce((total, f) => total + (f[clave] ?? 0), 0);

const celda = (c: Columna, f: HojaRow) =>
  'monto' in c ? valorFila.format(f[c.monto] ?? 0) : c.texto(f);

function total(config: ConfigHoja, etiqueta: string, filas: readonly HojaRow[]): TotalHoja[] {
  const primerMonto = config.columnas.findIndex((c) => 'monto' in c);
  if (primerMonto < 0) return [];
  const ultima = config.columnas.length - 1;
  const celdas = config.columnas.slice(primerMonto).map((c, i) => {
    if ('monto' in c) return formatoTotal(sumar(filas, c.monto), c.decimales);
    if (primerMonto + i !== ultima || config.suma.length === 0) return '';
    return formatoTotal(
      config.suma.reduce((t, clave) => t + sumar(filas, clave), 0),
      0,
    );
  });
  return [{ etiqueta, celdas }];
}

export function construirHoja(
  producto: ProductoEntrega,
  destino: 'word' | 'imprimir',
  filas: readonly HojaRow[],
  datos: { numero: string; cliente: string; fecha: string },
): HojaEntrega {
  const config = HOJAS[producto];
  const porPagina = destino === 'word' ? config.filasWord : config.filasImprimir;
  const nPaginas = Math.max(1, Math.ceil(filas.length / porPagina));

  return {
    titulo: config.titulo,
    ...datos,
    cliente: datos.cliente.toUpperCase(),
    observaciones: tx(filas[0]?.ObservacionEntrega),
    horizontal: config.horizontal,
    columnas: [
      { titulo: '#', ancho: 4 },
      ...config.columnas.map(({ titulo, ancho }) => ({ titulo, ancho })),
    ],
    paginas: Array.from({ length: nPaginas }, (_, p) => {
      const inicio = p * porPagina;
      const reales = filas.slice(inicio, inicio + porPagina);
      return {
        filas: Array.from({ length: porPagina }, (_, i) => {
          const f = reales[i];
          return [String(inicio + i + 1), ...config.columnas.map((c) => (f ? celda(c, f) : ''))];
        }),
        totales: [
          ...total(config, 'Total Página', reales),
          ...(p === nPaginas - 1 ? total(config, 'Total Final', filas) : []),
        ],
      };
    }),
  };
}
