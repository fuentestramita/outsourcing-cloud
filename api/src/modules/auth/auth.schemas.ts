import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';

const CLAVE_MINIMO = 8;
const CLAVE_MAXIMO = 128;

export const loginSchemas = {
  body: z.object({
    // The user name is a RUT. It reaches spLogin always written as 8.956.722-K.
    usuario: z
      .string()
      .max(20)
      .refine(esRutValido, 'Ingrese un RUT válido')
      .transform(formatearRut),
    clave: z.string().min(1, 'Ingrese su clave').max(CLAVE_MAXIMO),
  }),
};

export const cambiarClaveSchemas = {
  body: z
    .object({
      claveActual: z.string().min(1, 'Ingrese su clave antigua').max(CLAVE_MAXIMO),
      claveNueva: z
        .string()
        .min(CLAVE_MINIMO, `Mínimo ${String(CLAVE_MINIMO)} caracteres`)
        .max(CLAVE_MAXIMO, `Máximo ${String(CLAVE_MAXIMO)} caracteres`),
    })
    .strict()
    .refine((d) => d.claveActual !== d.claveNueva, {
      path: ['claveNueva'],
      error: 'La clave nueva debe ser distinta de la antigua',
    }),
};

export const seleccionarClienteSchemas = {
  body: z.object({ clienteId: z.number().int().positive() }),
};
