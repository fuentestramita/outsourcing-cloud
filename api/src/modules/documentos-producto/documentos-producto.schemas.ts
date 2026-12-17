import { z } from 'zod';
import { CODIGOS_PRODUCTO } from '../../shared/productos.js';

const producto = z.enum(CODIGOS_PRODUCTO, { error: 'Seleccione un producto' });

export const listaSchemas = {
  query: z.object({ producto: producto.optional() }),
};

export const idSchemas = {
  params: z.object({ id: z.coerce.number().int().positive().max(999_999_999) }),
};

const datos = z.object({
  producto,
  descripcion: z
    .string({ error: 'Ingrese la descripción' })
    .trim()
    .min(1, 'Ingrese la descripción')
    .max(128, 'Máximo 128 caracteres'),
});

export type DatosDocumentoProducto = z.infer<typeof datos>;

export const crearSchemas = { body: datos };

export const modificarSchemas = { ...idSchemas, body: datos };
