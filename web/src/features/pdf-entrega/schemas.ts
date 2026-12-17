import { z } from 'zod';
import { PRIMER_ANO } from '../../shared/lib/periodo';
import { PRODUCTOS } from '../../shared/lib/productos';

/** Products of the lstPDFEntrega.asp combo, in its order (no Despacho Correo). */
export const PRODUCTOS_ENTREGA = ['P', 'T', 'M', 'R', 'A', 'D'] as const;
export type ProductoEntrega = (typeof PRODUCTOS_ENTREGA)[number];

export const OPCIONES_PRODUCTO_ENTREGA = PRODUCTOS_ENTREGA.map((value) => ({
  value,
  label: PRODUCTOS[value],
}));

export const filtrosSchema = z.object({
  producto: z.enum(PRODUCTOS_ENTREGA, { error: 'Seleccione un producto' }),
  nroEntrega: z
    .string()
    .trim()
    .regex(/^\d{1,6}$/, 'Ingrese un número de hasta 6 dígitos'),
  ano: z.string().regex(/^\d{4}$/, 'Seleccione un año'),
});

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the screen asks the API for; it lives in the URL. */
export interface ConsultaPdfEntrega {
  producto: ProductoEntrega;
  nroEntrega: string;
  ano: string;
}

const esProducto = (valor: string | null): valor is ProductoEntrega =>
  PRODUCTOS_ENTREGA.some((p) => p === valor);

/** The search of the URL, or null when it is missing or invalid. */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaPdfEntrega | null {
  const producto = params.get('producto');
  const nroEntrega = params.get('nroEntrega') ?? '';
  const ano = params.get('ano') ?? '';
  const anoValido =
    /^\d{4}$/.test(ano) && Number(ano) >= PRIMER_ANO && Number(ano) <= hoy.getFullYear();
  if (!esProducto(producto) || !/^\d{1,6}$/.test(nroEntrega) || !anoValido) return null;
  return { producto, nroEntrega, ano };
}
