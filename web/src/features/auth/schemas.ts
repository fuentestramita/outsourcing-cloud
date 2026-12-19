import { z } from 'zod';
import { esRutValido } from '../../shared/lib/rut';

const CLAVE_MINIMO = 8;
export const CLAVE_MAXIMO = 128;
const MUY_LARGA = `Máximo ${String(CLAVE_MAXIMO)} caracteres`;

/** Same limits as the API (api/src/modules/auth/auth.schemas.ts). */
export const loginFormSchema = z.object({
  usuario: z.string().min(1, 'Ingrese su RUT').refine(esRutValido, 'RUT inválido'),
  clave: z.string().min(1, 'Ingrese su clave').max(CLAVE_MAXIMO, MUY_LARGA),
});

export type LoginForm = z.infer<typeof loginFormSchema>;

export const cambioClaveSchema = z
  .object({
    claveActual: z.string().min(1, 'Ingrese su clave antigua').max(CLAVE_MAXIMO, MUY_LARGA),
    claveNueva: z
      .string()
      .min(CLAVE_MINIMO, `Mínimo ${String(CLAVE_MINIMO)} caracteres`)
      .max(CLAVE_MAXIMO, MUY_LARGA),
    confirmacion: z.string().min(1, 'Confirme la clave nueva'),
  })
  .refine((d) => d.claveNueva !== d.claveActual, {
    path: ['claveNueva'],
    error: 'La clave nueva debe ser distinta de la antigua',
  })
  .refine((d) => d.confirmacion === d.claveNueva, {
    path: ['confirmacion'],
    error: 'La Clave ingresada no es igual a la Clave Confirmada',
  });

export type CambioClaveForm = z.infer<typeof cambioClaveSchema>;
