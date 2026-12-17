import { z } from 'zod';
import { claveFecha, esFechaValida } from '../../shared/lib/fecha';

/** Answer of GET /api/consultas-limbo. */
export const consultaLimboSchema = z.object({
  cliente: z.string(),
  usuario: z.string(),
  fecha: z.string(),
  resultados: z.number(),
});

export type ConsultaLimbo = z.infer<typeof consultaLimboSchema>;

export const paginaConsultasSchema = z.object({
  items: z.array(consultaLimboSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  desde: z.string(),
  hasta: z.string(),
});

const fecha = z.string().trim().refine(esFechaValida, { error: 'Fecha no válida (dd/mm/aaaa)' });

/** Filter form: same limits as the API (api/src/modules/consultas-limbo/*.schemas.ts). */
export const filtrosSchema = z
  .object({ desde: fecha, hasta: fecha })
  .refine(
    (f) =>
      !esFechaValida(f.desde) ||
      !esFechaValida(f.hasta) ||
      claveFecha(f.desde) <= claveFecha(f.hasta),
    { path: ['hasta'], error: 'Debe ser igual o posterior a la fecha inicial' },
  );

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaReporte {
  desde: string;
  hasta: string;
  page: number;
  pageSize: number;
}
