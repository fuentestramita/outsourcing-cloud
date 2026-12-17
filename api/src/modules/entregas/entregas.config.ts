/**
 * The four ENTREGAS screens of home.asp: the same flow, they change the product, how the PPU is
 * shown and the Observaciones column of the sheet.
 */
export const PRODUCTOS_ENTREGA = {
  // vwListadoEntrega.asp
  'primera-inscripcion': { codigo: 'P', ppuConDv: true, observacion: 'tabla' },
  // vwListadoEntregaTR.asp
  transferencia: { codigo: 'T', ppuConDv: true, observacion: 'transferencia' },
  // vwListadoEntregaTRBco.asp
  'transferencia-banco': { codigo: 'B', ppuConDv: true, observacion: 'transferencia' },
  // vwListadoEntregaRI.asp
  reingreso: { codigo: 'R', ppuConDv: false, observacion: 'reingreso' },
} as const;

export type ProductoEntrega = keyof typeof PRODUCTOS_ENTREGA;

export const productosEntrega = Object.keys(PRODUCTOS_ENTREGA) as [
  ProductoEntrega,
  ...ProductoEntrega[],
];

/** Correlativo type each ASP page reads: Transferencia Banco shares the one of Transferencia. */
export const tipoCorrelativo = (producto: ProductoEntrega) =>
  producto === 'transferencia-banco' ? 'T' : PRODUCTOS_ENTREGA[producto].codigo;
