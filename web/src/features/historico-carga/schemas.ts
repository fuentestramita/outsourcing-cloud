import { z } from 'zod';
import { claveFecha, esFechaValida } from '../../shared/lib/fecha';

/** Answer of GET /api/historico-carga. */
export const cargaSchema = z.object({
  id: z.number(),
  producto: z.string(),
  productoNombre: z.string(),
  fechaCarga: z.string(),
  ppu: z.string(),
  nroOperacion: z.string(),
  nroFactura: z.string(),
  correlativoCarga: z.number().nullable(),
  entrega: z.object({ ppu: z.string(), numero: z.string(), fecha: z.string() }).nullable(),
});

export type Carga = z.infer<typeof cargaSchema>;

export const paginaCargasSchema = z.object({
  items: z.array(cargaSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), { error: 'Fecha no válida (dd/mm/aaaa)' });

/** Filter form: same limits as the API (api/src/modules/historico-carga/*.schemas.ts). */
export const filtrosSchema = z
  .object({
    producto: z.string(),
    ano: z.string().min(1, 'Seleccione un año'),
    ppu: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9]{0,6}$/, 'Solo letras y números, hasta 6'),
    nroOperacion: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{0,15}$/, 'Solo letras, números y guion, hasta 15'),
    nroFactura: z
      .string()
      .trim()
      .regex(/^\d{0,18}$/, 'Solo números, hasta 18 dígitos'),
    correlativo: z.string(),
    desde: fecha,
    hasta: fecha,
  })
  .refine((f) => !f.hasta || f.desde, { path: ['desde'], error: 'Ingrese la fecha inicial' })
  .refine(
    (f) =>
      !f.desde ||
      !f.hasta ||
      !esFechaValida(f.desde) ||
      !esFechaValida(f.hasta) ||
      claveFecha(f.desde) <= claveFecha(f.hasta),
    { path: ['hasta'], error: 'Debe ser igual o posterior a la fecha inicial' },
  );

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaHistorico {
  ano: number;
  producto?: string;
  ppu?: string;
  nroOperacion?: string;
  nroFactura?: string;
  correlativo?: number;
  desde?: string;
  hasta?: string;
  page: number;
  pageSize: number;
}
