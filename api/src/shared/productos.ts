/** Products (TipoSolicitudID) offered to clients. Fixed in the ASP pages; kept here only once. */
export const PRODUCTOS = {
  P: 'Primera Inscripción',
  T: 'Transferencia',
  M: 'Mera Tenencia',
  R: 'Reingreso',
  A: 'Alzamiento',
  D: 'Reingreso MT',
  C: 'Despacho Correo',
} as const;

export type CodigoProducto = keyof typeof PRODUCTOS;

export const CODIGOS_PRODUCTO = Object.keys(PRODUCTOS) as [CodigoProducto, ...CodigoProducto[]];

/** Name of a product; an unknown code (old data) is shown as is. */
export function nombreProducto(codigo: string): string {
  return codigo in PRODUCTOS ? PRODUCTOS[codigo as CodigoProducto] : codigo;
}
