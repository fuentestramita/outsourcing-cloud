import { z } from 'zod';
import { limpiarRut } from '../../shared/lib/rut';

/** Answer of GET /api/direcciones. */
export const direccionSchema = z.object({
  producto: z.string(),
  productoNombre: z.string(),
  nroOperacion: z.string(),
  rut: z.string(),
  razonSocial: z.string(),
  direccion: z.string(),
  numero: z.string(),
  complemento: z.string(),
  comuna: z.string(),
  ciudad: z.string(),
  contacto: z.string(),
  telefonoContacto: z.string(),
  emailContacto: z.string(),
});

export type Direccion = z.infer<typeof direccionSchema>;

export const paginaDireccionesSchema = z.object({
  items: z.array(direccionSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/** Same check as the API: format only, the check digit is not verified (records may have a wrong one). */
export const esRutBuscable = (valor: string) => /^\d{6,8}[0-9K]$/.test(limpiarRut(valor));

/** Filter form: same limits as the API (api/src/modules/direcciones/direcciones.schemas.ts). */
export const filtrosSchema = z
  .object({
    rut: z
      .string()
      .trim()
      .refine((v) => v === '' || esRutBuscable(v), { error: 'RUT no válido (ej.: 12.345.678-5)' }),
    nroOperacion: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{0,15}$/, 'Solo letras, números y guion, hasta 15'),
  })
  .refine((f) => f.rut || f.nroOperacion, {
    path: ['rut'],
    error: 'Ingrese el RUT o el N° de operación',
  });

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. Without a filter nothing is searched. */
export interface ConsultaDirecciones {
  rut?: string;
  nroOperacion?: string;
  page: number;
  pageSize: number;
}
