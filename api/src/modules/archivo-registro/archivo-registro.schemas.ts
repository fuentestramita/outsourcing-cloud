import { z } from 'zod';

/** Max ids in one file: far above the pending Mera Tenencia of any client. */
export const MAX_IDS = 5000;

const ids = z
  .array(z.number().int().positive().max(999_999_999_999), { error: 'Trámites no válidos' })
  .min(1, 'Seleccione al menos un trámite')
  .max(MAX_IDS, `Seleccione como máximo ${MAX_IDS} trámites`)
  .transform((lista) => [...new Set(lista)]);

const correlativo = z
  .number({ error: 'El Correlativo es inválido' })
  .int('El Correlativo es inválido')
  .positive('El Correlativo es inválido')
  .max(2_147_483_647, 'El Correlativo es inválido');

export const vistaPreviaSchemas = {
  body: z.object({ ids }).strict(),
};

export const generarSchemas = {
  body: z.object({ ids, correlativo }).strict(),
};

const ano = z.coerce
  .number({ error: 'Año no válido' })
  .int('Año no válido')
  .min(2000, 'Año no válido')
  .max(new Date().getFullYear() + 1, 'Año no válido')
  .default(() => new Date().getFullYear());

/** Without correlativo: the pending ones. With it: the Mera Tenencia of that send of the year. */
export const listaSchemas = {
  query: z.object({
    correlativo: z.coerce.number().pipe(correlativo).optional(),
    ano,
  }),
};

export const envioSchemas = {
  params: z.object({ correlativo: z.coerce.number().pipe(correlativo) }),
  query: z.object({ ano }),
};
