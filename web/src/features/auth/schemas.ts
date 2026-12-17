import { z } from 'zod';
import { esRutValido } from '../../shared/lib/rut';

/** Same limits as the API (api/src/modules/auth/auth.schemas.ts). */
export const loginFormSchema = z.object({
  usuario: z.string().min(1, 'Ingrese su RUT').refine(esRutValido, 'RUT inválido'),
  clave: z.string().min(1, 'Ingrese su clave').max(20, 'Máximo 20 caracteres'),
});

export type LoginForm = z.infer<typeof loginFormSchema>;
