// Copy of api/src/shared/productos.ts (sharing code between api and web is pending, CLAUDE.md §9.4).

/** Products (TipoSolicitudID) offered to clients. */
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

export const OPCIONES_PRODUCTO = CODIGOS_PRODUCTO.map((value) => ({
  value,
  label: PRODUCTOS[value],
}));

export function esCodigoProducto(value: unknown): value is CodigoProducto {
  return typeof value === 'string' && value in PRODUCTOS;
}
