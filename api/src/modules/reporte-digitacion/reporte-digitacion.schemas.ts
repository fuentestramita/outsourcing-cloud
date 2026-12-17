import { z } from 'zod';
import { fechaSchema } from '../../shared/fecha.js';

const dos = (n: number) => String(n).padStart(2, '0');

/** As the ASP: from the first to the last day of the current month. */
export function mesActual(hoy = new Date()) {
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const mesAno = `${dos(hoy.getMonth() + 1)}/${String(hoy.getFullYear())}`;
  return { fechaInicio: `01/${mesAno}`, fechaFin: `${dos(ultimo)}/${mesAno}` };
}

export const listaSchemas = {
  query: z.object({
    fechaInicio: fechaSchema.default(() => mesActual().fechaInicio),
    fechaFin: fechaSchema.default(() => mesActual().fechaFin),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    pageSize: z.coerce.number().int().min(10).max(100).default(50),
  }),
};

export type ListaDigitacionQuery = z.output<typeof listaSchemas.query>;
