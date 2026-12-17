import { z } from 'zod';
import type { Opcion } from '../../shared/ui/form/CampoSelect';

export const PRODUCTOS = ['P', 'T', 'M', 'A', 'R', 'X', 'D', 'C'] as const;
export type Producto = (typeof PRODUCTOS)[number];

// Same order and texts as the list of carga.asp.
export const opcionesProducto: Opcion<Producto>[] = [
  { value: 'P', label: 'Primera Inscripcion' },
  { value: 'T', label: 'Transferencia' },
  { value: 'M', label: 'Mera Tenencia' },
  { value: 'A', label: 'Alzamiento' },
  { value: 'R', label: 'Reingreso' },
  { value: 'X', label: 'PRE-TRANSFERENCIA' },
  { value: 'D', label: 'Carga Direcciones Despacho Correo' },
  { value: 'C', label: 'Carga Documentos' },
];

export const MAX_BYTES = 10 * 1024 * 1024;
const EXCEL = /\.xlsx?$/i;

export const cargaSchema = z.object({
  producto: z.enum(PRODUCTOS, { error: 'Seleccione el producto' }),
  archivo: z.union([z.instanceof(File), z.null()]).superRefine((archivo: File | null, ctx) => {
    if (archivo === null) {
      ctx.addIssue({ code: 'custom', message: 'Seleccione un archivo Excel (.xls o .xlsx)' });
    } else if (!EXCEL.test(archivo.name)) {
      ctx.addIssue({ code: 'custom', message: 'El archivo debe ser .xls o .xlsx' });
    } else if (archivo.size > MAX_BYTES) {
      ctx.addIssue({ code: 'custom', message: 'El archivo no puede superar 10 MB' });
    }
  }),
});

export type CargaForm = z.input<typeof cargaSchema>;

export const resultadoSchema = z.object({
  producto: z.enum(PRODUCTOS),
  filas: z.number(),
  cargadas: z.number(),
  omitidas: z.number(),
  duplicados: z.object({
    forzable: z.boolean(),
    titulos: z.array(z.string()),
    filas: z.array(z.object({ fila: z.number(), valores: z.array(z.string()) })),
  }),
  errores: z.array(z.object({ fila: z.number(), mensaje: z.string() })),
});

export type Resultado = z.infer<typeof resultadoSchema>;
