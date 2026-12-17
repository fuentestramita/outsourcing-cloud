import { z } from 'zod';
import { request } from '../../../shared/lib/http';

const clienteSchema = z.object({ id: z.number(), nombre: z.string(), logo: z.string().nullable() });
export type Cliente = z.infer<typeof clienteSchema>;

/** Active clients the user can work with, in the order the API gives (same as the ASP). */
export async function fetchClientes(signal?: AbortSignal): Promise<Cliente[]> {
  const { items } = await request('/clientes', z.object({ items: z.array(clienteSchema) }), {
    ...(signal ? { signal } : {}),
  });
  return items;
}
