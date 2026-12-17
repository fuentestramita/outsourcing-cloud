import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';
import { ppuSchema } from '../formulario-producto/comun';

export const MAX_RECHAZOS = 4;

const rechazoSchema = z.object({
  nroSolicitud: z.string(),
  fecha: z.string(),
  oficina: z.string(),
});

export const reingresoSchema = z.object({
  id: z.number(),
  ppu: z.string(),
  ppuDv: z.string(),
  nroOperacion: z.string(),
  nroSolicitudRnvm: z.string(),
  entregaListado: z.boolean(),
  fechaSolicitudRnvm: z.string(),
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  material: z.string(),
  oficina: z.string(),
  fechaRecepcionBanco: z.string(),
  estadoId: z.number().nullable(),
  avisoCav: z.boolean(),
  correlativoEntrega: z.string(),
  folio: z.string(),
  observacionesLimbo: z.array(z.number()),
  causaRechazo: z.string(),
  solicitudBanco: z.boolean(),
  fechaSolicitudBanco: z.string(),
  documentosSolicitados: z.string(),
  pdf: z.string(),
  anoFiltro: z.number(),
  rechazos: z.array(rechazoSchema),
});

export type Reingreso = z.infer<typeof reingresoSchema>;

export const busquedaSchema = z.object({
  reingreso: reingresoSchema.nullable(),
  productos: z.array(z.string()),
});

export type BusquedaReingreso = z.infer<typeof busquedaSchema>;

const opcionSchema = z.object({ id: z.number(), nombre: z.string() });
export const catalogosSchema = z.object({
  estados: z.array(opcionSchema),
  observacionesLimbo: z.array(z.object({ id: z.number(), texto: z.string() })),
});

export type Catalogos = z.infer<typeof catalogosSchema>;

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), 'Fecha no válida (dd/mm/aaaa)');

const numero = (digitos: number) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{0,${String(digitos)}}$`), 'Solo números');

const filaRechazo = z
  .object({
    nroSolicitud: z.string().trim(),
    fecha,
    oficina: z.string().trim().max(1024, 'Máximo 1024 caracteres'),
  })
  .superRefine((r, ctx) => {
    const usada = r.nroSolicitud !== '' || r.fecha !== '' || r.oficina !== '';
    if (usada && !/^\d{1,18}$/.test(r.nroSolicitud)) {
      ctx.addIssue({
        code: 'custom',
        path: ['nroSolicitud'],
        message: 'Ingrese el Nro Solicitud (solo números)',
      });
    }
  });

export const formSchema = z.object({
  anoFiltro: z.string(),
  ppu: z.string().trim().min(1, 'Ingrese la patente').pipe(ppuSchema),
  ppuDv: z
    .string()
    .trim()
    .regex(/^[0-9Kk]?$/, 'Dígito no válido'),
  nroOperacion: z.string().trim().max(15, 'Máximo 15 caracteres'),
  material: z.string().trim().max(128, 'Máximo 128 caracteres'),
  fechaRecepcionBanco: fecha,
  correlativoEntrega: numero(9),
  nroSolicitudRnvm: numero(18),
  entregaListado: z.boolean(),
  fechaSolicitudRnvm: fecha,
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  oficina: z.string().trim().max(50, 'Máximo 50 caracteres'),
  estadoId: z.string(),
  avisoCav: z.boolean(),
  folio: numero(18),
  observacionesLimbo: z.array(z.string()),
  rechazos: z.array(filaRechazo).length(MAX_RECHAZOS),
  causaRechazo: z.string().trim().max(128, 'Máximo 128 caracteres'),
  solicitudBanco: z.boolean(),
  fechaSolicitudBanco: fecha,
  documentosSolicitados: z.string().trim().max(2048, 'Máximo 2048 caracteres'),
});

export type ReingresoForm = z.input<typeof formSchema>;
export type ReingresoFormValido = z.output<typeof formSchema>;

/** What the API receives (the PDF name is not sent: the API names it after the plate). */
export interface DatosReingreso {
  ppu: string;
  ppuDv: string;
  nroOperacion: string;
  nroSolicitudRnvm: string;
  entregaListado: boolean;
  fechaSolicitudRnvm: string;
  chkRut: boolean;
  chkEc: boolean;
  material: string;
  oficina: string;
  fechaRecepcionBanco: string;
  estadoId: number | null;
  avisoCav: boolean;
  correlativoEntrega: string;
  folio: string;
  observacionesLimbo: number[];
  causaRechazo: string;
  solicitudBanco: boolean;
  fechaSolicitudBanco: string;
  documentosSolicitados: string;
  anoFiltro: number;
  rechazos: { nroSolicitud: string; fecha: string; oficina: string }[];
}
