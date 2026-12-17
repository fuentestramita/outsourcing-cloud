import { z } from 'zod';

/** Products of lstReporteGestion.asp, in the order of its combo and its tables. */
export const PRODUCTOS_GESTION = {
  P: 'Primera Inscripción',
  M: 'Mera Tenencia',
  T: 'Transferencia',
  A: 'Alzamiento',
} as const;

export type ProductoGestion = keyof typeof PRODUCTOS_GESTION;

export const esProductoGestion = (valor: unknown): valor is ProductoGestion =>
  typeof valor === 'string' && valor in PRODUCTOS_GESTION;

export const TODOS = 'todos';

/** Answer of GET /api/reporte-gestion. */
const conteosSchema = z.object({
  solicitadas: z.number(),
  entregadas: z.number(),
  aceptadas: z.number(),
  ingresadas: z.number(),
  rechazadas: z.number(),
  reparos: z.number(),
});

export type Conteos = z.infer<typeof conteosSchema>;

export const reporteSchema = z.object({
  secciones: z.array(
    z.object({
      producto: z.enum(['P', 'M', 'T', 'A']),
      meses: z.array(
        z.object({
          mes: z.number(),
          conteos: conteosSchema,
          /** Only Transferencia: the month split by destination. */
          detalle: z.object({ aBanco: conteosSchema, aCliente: conteosSchema }).optional(),
        }),
      ),
      total: conteosSchema,
    }),
  ),
});

export type ReporteGestion = z.infer<typeof reporteSchema>;
export type SeccionGestion = ReporteGestion['secciones'][number];

/** Filter form: every value comes from a combo. */
export const filtrosSchema = z.object({
  producto: z.string(),
  ano: z.string().min(1, 'Seleccione un año'),
  mes: z.string(),
});

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the screen asks the API for; it lives in the URL. */
export interface ConsultaGestion {
  producto: ProductoGestion | typeof TODOS;
  ano: number | typeof TODOS;
  mes: number | typeof TODOS;
}
