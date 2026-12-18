import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from 'docx';
import type { HojaEntrega, TotalHoja } from './reporte-entregas.hoja.js';

// Letter paper with 1 cm margins, in twentieths of a point.
const CARTA = { corto: 12_240, largo: 15_840 };
const MARGEN = 567;
const ANCHO_OBSERVACIONES = 6_750;
const ALTO_FILA = 230;

const FUENTE = 'Arial';
// Half-points.
const TAMANO = 16;
const TAMANO_TABLA = 14;

const LEYENDA =
  'La firma de este documento implica la aceptación total de los documentos y valores informados';

type Alineacion = (typeof AlignmentType)[keyof typeof AlignmentType];

// Characters XML 1.0 does not allow would make Word reject the file.
// eslint-disable-next-line no-control-regex
const limpio = (texto: string) => texto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const run = (texto: string, opciones: { bold?: boolean; size?: number; break?: number } = {}) =>
  new TextRun({ text: limpio(texto), ...opciones });

function celda(
  texto: string,
  ancho: number,
  {
    bold = false,
    alineacion = AlignmentType.CENTER,
    columnas = 1,
    fondo,
  }: { bold?: boolean; alineacion?: Alineacion; columnas?: number; fondo?: string } = {},
) {
  return new TableCell({
    width: { size: ancho, type: WidthType.DXA },
    columnSpan: columnas,
    verticalAlign: VerticalAlignTable.CENTER,
    ...(fondo ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: fondo } } : {}),
    children: [
      new Paragraph({
        alignment: alineacion,
        children: [run(texto, { bold, size: TAMANO_TABLA })],
      }),
    ],
  });
}

const suma = (valores: readonly number[]) => valores.reduce((t, v) => t + v, 0);

function filaTotal({ etiqueta, celdas }: TotalHoja, anchos: readonly number[]) {
  const previas = anchos.length - celdas.length;
  return new TableRow({
    cantSplit: true,
    children: [
      celda(etiqueta, suma(anchos.slice(0, previas)), {
        bold: true,
        alineacion: AlignmentType.LEFT,
        columnas: previas,
      }),
      ...celdas.map((texto, i) =>
        celda(texto, anchos[previas + i] ?? 0, {
          alineacion: AlignmentType.RIGHT,
          // The last one is the sum of the amounts, in bold as the ASP.
          bold: i === celdas.length - 1,
        }),
      ),
    ],
  });
}

function tablaDatos(
  hoja: HojaEntrega,
  pagina: HojaEntrega['paginas'][number],
  anchos: readonly number[],
) {
  return new Table({
    width: { size: suma(anchos), type: WidthType.DXA },
    columnWidths: [...anchos],
    layout: TableLayoutType.FIXED,
    margins: { left: 40, right: 40 },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: hoja.columnas.map((c, i) =>
          celda(c.titulo, anchos[i] ?? 0, { bold: true, fondo: 'DFE5EC' }),
        ),
      }),
      ...pagina.filas.map(
        (fila) =>
          new TableRow({
            cantSplit: true,
            height: { value: ALTO_FILA, rule: HeightRule.ATLEAST },
            children: fila.map((texto, i) => celda(texto, anchos[i] ?? 0)),
          }),
      ),
      ...pagina.totales.map((t) => filaTotal(t, anchos)),
    ],
  });
}

function cuadroObservaciones(observaciones: string) {
  const borde = { style: BorderStyle.SINGLE, size: 4, color: 'C0C0C0' };
  return new Table({
    alignment: AlignmentType.RIGHT,
    width: { size: ANCHO_OBSERVACIONES, type: WidthType.DXA },
    columnWidths: [ANCHO_OBSERVACIONES],
    layout: TableLayoutType.FIXED,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    borders: { top: borde, bottom: borde, left: borde, right: borde },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: ANCHO_OBSERVACIONES, type: WidthType.DXA },
            children: [
              new Paragraph({ children: [run('Observaciones', { bold: true })] }),
              new Paragraph({
                children: observaciones
                  .split(/\r?\n/)
                  .map((linea, i) => run(linea, i > 0 ? { break: 1 } : {})),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

/** The delivery sheet as a .docx file, built in memory (CLAUDE.md §5.12). */
export function wordEntrega(hoja: HojaEntrega): Promise<Buffer> {
  const ancho = (hoja.horizontal ? CARTA.largo : CARTA.corto) - 2 * MARGEN;
  const relativo = suma(hoja.columnas.map((c) => c.ancho));
  const anchos = hoja.columnas.map((c) => Math.floor((c.ancho * ancho) / relativo));

  const encabezado = [
    new Paragraph({
      children: [run('tramita', { bold: true, size: 28 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        run('Entrega Documentos', { bold: true, size: 24 }),
        run(hoja.titulo, { bold: true, size: 24, break: 1 }),
      ],
    }),
    new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(hoja.numero, { bold: true })] }),
    new Paragraph({
      spacing: { after: 100 },
      tabStops: [{ type: TabStopType.RIGHT, position: ancho }],
      children: [
        run('CLIENTE '),
        run(hoja.cliente, { bold: true }),
        new TextRun({ children: ['\t', hoja.fecha] }),
      ],
    }),
  ];

  const contenido = hoja.paginas.flatMap((pagina, p) => [
    ...(p === 0 ? encabezado : [new Paragraph({ pageBreakBefore: true, children: [] })]),
    tablaDatos(hoja, pagina, anchos),
    // Word joins two tables without a paragraph between them.
    new Paragraph({ spacing: { line: 60, lineRule: 'exact' }, children: [] }),
    cuadroObservaciones(p === 0 ? hoja.observaciones : ''),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [run(`Página : ${String(p + 1)}`)],
    }),
    new Paragraph({
      spacing: { before: 120 },
      children: [run('Recibe: _____________________________________')],
    }),
    new Paragraph({ spacing: { before: 120 }, children: [run(LEYENDA)] }),
  ]);

  const documento = new Document({
    creator: 'tramita',
    title: `Entrega Documentos ${hoja.titulo} ${hoja.numero}`,
    styles: { default: { document: { run: { font: FUENTE, size: TAMANO } } } },
    sections: [
      {
        properties: {
          page: {
            // The library swaps both sides when the page is landscape.
            size: {
              width: CARTA.corto,
              height: CARTA.largo,
              orientation: hoja.horizontal ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: { top: MARGEN, right: MARGEN, bottom: MARGEN, left: MARGEN },
          },
        },
        children: contenido,
      },
    ],
  });
  return Packer.toBuffer(documento);
}
