import { z } from 'zod';

/** First year of the "Año proceso" list of pagPrintDespachoCorreo.asp. */
export const PRIMER_ANO = 2008;
/** spListaImpresionDespachoCorreo takes @Inicio as smallint. */
export const MAX_INICIO = 32_767;

/** Products of the re-print filter, in the ASP order ('' = Todos Los Productos). */
export const PRODUCTOS_REIMPRESION = ['P', 'T', 'M', 'R', 'A', 'D'] as const;

export const reimpresionSchemas = {
  query: z
    .object({
      producto: z.enum(PRODUCTOS_REIMPRESION).optional(),
      // -1 = Todos, as the ASP; by default the current year.
      ano: z.coerce
        .number({ error: 'Año no válido' })
        .int('Año no válido')
        .refine(
          (valor) => valor === -1 || (valor >= PRIMER_ANO && valor <= new Date().getFullYear() + 1),
          'Año no válido',
        )
        .default(() => new Date().getFullYear()),
      ppu: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{0,6}$/, 'PPU no válida')
        .default(''),
      page: z.coerce.number().int().min(1).max(100_000).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    .refine((q) => (q.page - 1) * q.pageSize + 1 <= MAX_INICIO, {
      error: 'Página demasiado lejana: acote la búsqueda con los filtros',
      path: ['page'],
    }),
};

export type ReimpresionQuery = z.output<typeof reimpresionSchemas.query>;

export const reimprimirSchemas = {
  params: z.object({ id: z.coerce.number().int().positive().max(999_999_999_999) }),
};
