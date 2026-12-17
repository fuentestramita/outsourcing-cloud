/** Cell padding of the table, both sides, plus a small margin. */
const RELLENO = 34;
/** Average width of a header character (13 px, semibold), rounded up so the title fits. */
const ANCHO_LETRA = 8;
const ANCHO_MINIMO = 56;

/**
 * Props of a PDF column of a list: the title, the icon centered and a width that fits the title.
 * The width must be in pixels: with the sticky header the table has a fixed layout, so a column
 * never grows to fit its content. Use: `{ key, ...columnaPdf('PDF'), render: … }`.
 */
export function columnaPdf(titulo: string) {
  return {
    title: titulo,
    align: 'center',
    width: Math.max(ANCHO_MINIMO, titulo.length * ANCHO_LETRA + RELLENO),
    onHeaderCell: () => ({ style: { whiteSpace: 'nowrap' } }),
  } as const;
}
