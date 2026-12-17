import { z } from 'zod';
import { CODIGOS_PRODUCTO } from '../../shared/lib/productos';

/** Answer of the API. */
export const documentoSchema = z.object({
  id: z.number(),
  producto: z.string(),
  productoNombre: z.string(),
  descripcion: z.string(),
  pdf: z.string().nullable(),
});

export type DocumentoProducto = z.infer<typeof documentoSchema>;

export const listaDocumentosSchema = z.object({
  items: z.array(documentoSchema),
  total: z.number(),
});

/** Form data: same rules as the API (api/src/modules/documentos-producto/*.schemas.ts). */
export const documentoFormSchema = z.object({
  producto: z.enum(CODIGOS_PRODUCTO, { error: 'Seleccione un producto' }),
  descripcion: z.string().trim().min(1, 'Ingrese la descripción').max(128, 'Máximo 128 caracteres'),
});

export type DocumentoForm = z.infer<typeof documentoFormSchema>;
