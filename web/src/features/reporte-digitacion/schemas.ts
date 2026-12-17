import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';

/** Answer of GET /api/reporte-digitacion. */
export const digitacionSchema = z.object({
  numero: z.number(),
  usuario: z.string(),
  formulario: z.string(),
  tiempo: z.string(),
  inicio: z.string(),
  equipo: z.string(),
});

export type Digitacion = z.infer<typeof digitacionSchema>;

export const paginaDigitacionSchema = z.object({
  items: z.array(digitacionSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

const fecha = z
  .string()
  .trim()
  .min(1, 'Ingrese la fecha')
  .refine(esFechaValida, { error: 'Fecha no válida (dd/mm/aaaa)' });

/** Filter form: same rules as the API (api/src/modules/reporte-digitacion/*.schemas.ts). */
export const filtrosSchema = z.object({ fechaInicio: fecha, fechaFin: fecha });

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaDigitacion extends Filtros {
  page: number;
  pageSize: number;
}
