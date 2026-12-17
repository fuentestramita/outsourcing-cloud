import { z } from 'zod';

export const pendienteSchema = z.object({
  id: z.number(),
  enviado: z.boolean(),
  ppu: z.string(),
  rutPropietarioActual: z.string(),
  tituloMeraTenencia: z.string(),
  calidadMeraTenencia: z.string(),
  rutMeroTenedor: z.string(),
  tipoDocumento: z.string(),
  naturalezaDocumento: z.string(),
  nroDocumento: z.string(),
  fechaDocumento: z.string(),
  lugarDocumento: z.string(),
  autorizanteDocumento: z.string(),
  tribunal: z.string(),
  anoCausa: z.string(),
});

export type Pendiente = z.infer<typeof pendienteSchema>;

export const pendientesSchema = z.object({
  ultimoCorrelativo: z.number(),
  items: z.array(pendienteSchema),
});

export const vistaPreviaSchema = z.object({ lineas: z.number(), texto: z.string() });

export type VistaPrevia = z.infer<typeof vistaPreviaSchema>;

const entero = (mensaje: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}$/, mensaje);

/** Correlativo Envio: a number above the last one of the year, as lstArchivoEnviar.asp checks. */
export const envioSchema = (ultimo: number) =>
  z.object({
    correlativo: entero('El Correlativo es inválido').refine(
      (valor) => Number(valor) > ultimo,
      `El Nro Correlativo debe ser mayor a ${String(ultimo)}`,
    ),
  });

export type Envio = z.infer<ReturnType<typeof envioSchema>>;

/** Filtros: without correlativo the pending ones; with it, the Mera Tenencia of that send. */
export const filtrosSchema = z.object({
  correlativo: z
    .string()
    .trim()
    .regex(/^\d{0,9}$/, 'El Correlativo es inválido')
    .refine((valor) => valor === '' || Number(valor) > 0, 'El Correlativo es inválido'),
  ano: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Año no válido')
    .refine((valor) => Number(valor) >= 2000, 'Año no válido'),
});

export type Filtros = z.infer<typeof filtrosSchema>;

/** Filter applied to the table: the send of a year, or null for the pending ones. */
export interface EnvioBuscado {
  correlativo: number;
  ano: number;
}
