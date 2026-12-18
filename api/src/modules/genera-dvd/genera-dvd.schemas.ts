import { z } from 'zod';
import { PRIMER_ANO } from '../control-entregas/control-entregas.schemas.js';

/**
 * Products of the lstGeneraDVD.asp combo. "Todos Los Productos" is left out: the ASP sent an
 * empty type and spListaArchivosDVD never returned rows for it (user decision, 2026-12-18).
 */
export const PRODUCTOS_DVD = ['P', 'T', 'M', 'R', 'A', 'D'] as const;
export type ProductoDvd = (typeof PRODUCTOS_DVD)[number];

/** The ASP offers "Todos" (-1) and the years from next year back to 2008. */
export const TODOS_LOS_ANOS = -1;

const correlativo = z
  .string()
  .trim()
  .regex(/^\d{1,5}$/, 'Ingrese un número de hasta 5 dígitos')
  .transform(Number)
  .refine((n) => n >= 1 && n <= 32767, 'Correlativo no válido');

const filtrosDvd = z
  .object({
    producto: z.enum(PRODUCTOS_DVD, { error: 'Seleccione un producto' }),
    mes: z.coerce
      .number({ error: 'Mes no válido' })
      .int('Mes no válido')
      .min(1, 'Mes no válido')
      .max(12, 'Mes no válido'),
    ano: z.coerce
      .number({ error: 'Año no válido' })
      .int('Año no válido')
      .refine(
        (n) => n === TODOS_LOS_ANOS || (n >= PRIMER_ANO && n <= new Date().getFullYear() + 1),
        'Año no válido',
      ),
    correlativoInicio: correlativo.optional(),
    correlativoFin: correlativo.optional(),
    nroOperacion: z
      .string()
      .trim()
      .regex(/^\d{1,15}$/, 'Ingrese solo números (hasta 15 dígitos)')
      .transform(Number)
      .optional(),
  })
  .strict()
  .superRefine((f, ctx) => {
    if (f.correlativoFin !== undefined && f.correlativoInicio === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoInicio'],
        message: 'Ingrese el correlativo inicial',
      });
    }
    if (
      f.correlativoInicio !== undefined &&
      f.correlativoFin !== undefined &&
      f.correlativoFin < f.correlativoInicio
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoFin'],
        message: 'El correlativo final no puede ser menor que el inicial',
      });
    }
  });

export type FiltrosDvd = z.output<typeof filtrosDvd>;

/** GET /api/genera-dvd/excel: the Excel of the listing. */
export const excelSchemas = { query: filtrosDvd };

/** POST /api/genera-dvd/zip: the ZIP of the PDFs (POST, because it answers a download token). */
export const zipSchemas = { body: filtrosDvd };
