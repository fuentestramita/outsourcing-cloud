import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';

export const loginSchemas = {
  body: z.object({
    // The user name is a RUT. It reaches spLogin always written as 8.956.722-K.
    usuario: z
      .string()
      .max(20)
      .refine(esRutValido, 'Ingrese un RUT válido')
      .transform(formatearRut),
    clave: z.string().min(1, 'Ingrese su clave').max(20),
  }),
};

export const seleccionarClienteSchemas = {
  body: z.object({ clienteId: z.number().int().positive() }),
};
