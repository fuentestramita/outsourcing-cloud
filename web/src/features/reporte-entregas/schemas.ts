import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';

/** Products of lstReporteEntrega.asp, in its order (Transferencia a Banco and Alzamiento are commented out). */
export const PRODUCTOS_ENTREGA = {
  P: 'Primera Inscripción',
  T: 'Transferencia',
  R: 'Reingreso',
} as const;

export type ProductoEntrega = keyof typeof PRODUCTOS_ENTREGA;

export const esProductoEntrega = (valor: unknown): valor is ProductoEntrega =>
  typeof valor === 'string' && valor in PRODUCTOS_ENTREGA;

export const TODOS = 'todos';

/** Answer of GET /api/reporte-entregas. */
export const entregaSchema = z.object({
  id: z.number(),
  numero: z.number(),
  correlativo: z.string(),
  ppu: z.string(),
  fechaRecepcion: z.string(),
  fechaEntrega: z.string(),
  nroFactura: z.string(),
  nroOperacion: z.string(),
});

export type Entrega = z.infer<typeof entregaSchema>;

export const paginaEntregasSchema = z.object({
  items: z.array(entregaSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/** GET /api/reporte-entregas/:producto/:ano/:nroEntrega: the sheet, ready to draw. */
export const hojaEntregaSchema = z.object({
  titulo: z.string(),
  numero: z.string(),
  cliente: z.string(),
  fecha: z.string(),
  observaciones: z.string(),
  columnas: z.array(z.object({ titulo: z.string() })),
  paginas: z.array(
    z.object({
      filas: z.array(z.array(z.string())),
      totales: z.array(z.object({ etiqueta: z.string(), celdas: z.array(z.string()) })),
    }),
  ),
});

export type HojaEntrega = z.infer<typeof hojaEntregaSchema>;

/** One delivery. */
export interface ParametrosHoja {
  producto: ProductoEntrega;
  ano: number;
  nroEntrega: number;
}

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), { error: 'Fecha no válida (dd/mm/aaaa)' });

export const SIN_FILTRO = 'Ingrese Nro.Entrega, Fecha Entrega o Fecha Recepción Banco';

/** Filter form: same limits and rule as the API (api/src/modules/reporte-entregas/*.schemas.ts). */
export const filtrosSchema = z
  .object({
    producto: z.string(),
    ano: z.string().min(1, 'Seleccione un año'),
    nroEntrega: z
      .string()
      .trim()
      .regex(/^\d{0,9}$/, 'Solo números, hasta 9 dígitos')
      .refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0'),
    fechaEntrega: fecha,
    fechaRecepcion: fecha,
  })
  .refine((f) => f.nroEntrega || f.fechaEntrega || f.fechaRecepcion, {
    path: ['nroEntrega'],
    error: SIN_FILTRO,
  });

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaEntregas {
  producto: ProductoEntrega;
  /** A year or TODOS. */
  ano: number | typeof TODOS;
  nroEntrega?: number;
  fechaEntrega?: string;
  fechaRecepcion?: string;
  page: number;
  pageSize: number;
}
