import { z } from 'zod';
import { limpiarRut } from '../../shared/rut.js';

/**
 * At least one filter: the procedure without filters returns every address of every client.
 * The RUT is checked for format only (not the check digit), so records typed with a wrong
 * check digit can still be found, as in the ASP.
 */
export const busquedaSchemas = {
  query: z
    .object({
      rut: z
        .string()
        .trim()
        .transform(limpiarRut)
        .refine((rut) => /^\d{6,8}[0-9K]$/.test(rut), 'RUT no válido (ej.: 12.345.678-5)')
        // Stored as in the ASP search: without dots, with dash ("12345678-5").
        .transform((rut) => `${rut.slice(0, -1)}-${rut.slice(-1)}`)
        .optional(),
      nroOperacion: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9-]{1,15}$/, 'Solo letras, números y guion, hasta 15')
        .optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(10).max(100).default(50),
    })
    .refine((q) => q.rut !== undefined || q.nroOperacion !== undefined, {
      path: ['rut'],
      error: 'Ingrese el RUT o el N° de operación',
    }),
};

export type BusquedaDireccionesQuery = z.output<typeof busquedaSchemas.query>;
