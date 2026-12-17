import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';
import { ppuSchema } from '../formulario-producto/comun';

export const alzamientoSchema = z.object({
  id: z.number().nullable(),
  anoFiltro: z.number(),
  ppu: z.string(),
  ppuDv: z.string(),
  fechaRecepcionBanco: z.string(),
  nroOperacion: z.string(),
  observacionEntregaId: z.number().nullable(),
  material: z.string(),
  inscripcionOriginal: z.boolean(),
  estadoTransferencia: z.string(),
  fechaIngresoRnvm: z.string(),
  estadoId: z.number().nullable(),
  comentario: z.string(),
  fechaSolicitudRnvm: z.string(),
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  pdf: z.string(),
  nroSolicitudRnvm: z.string(),
  folio: z.string(),
  oficina: z.string(),
  observacionesLimbo: z.array(z.number()),
  valorTramita: z.string(),
  valorNotaria: z.string(),
  valorAnotacion: z.string(),
  entregaAlzamiento: z.boolean(),
  oficinaSolicitudMt: z.string(),
  nroSolicitudMt: z.string(),
  fechaSolicitudMt: z.string(),
  anotacionMeraTenencia: z.boolean(),
  anotacionProhibiciones: z.boolean(),
  declaracionJurada: z.boolean(),
  mandatoSeguro: z.boolean(),
  copiaContratoLeasing: z.boolean(),
  escrituraAlzamiento: z.boolean(),
  factura: z.boolean(),
  actaEntregaVoluntaria: z.boolean(),
  ordenJudicial: z.boolean(),
});

export type Alzamiento = z.infer<typeof alzamientoSchema>;

export const busquedaSchema = z.object({
  alzamiento: alzamientoSchema.nullable(),
  desdeTransferencia: z.boolean(),
  productos: z.array(z.string()),
});

export const catalogosSchema = z.object({
  estados: z.array(z.object({ id: z.number(), nombre: z.string() })),
  observacionesLimbo: z.array(z.object({ id: z.number(), texto: z.string() })),
  observacionesEntrega: z.array(z.object({ id: z.number(), texto: z.string() })),
  montos: z.object({
    tramita: z.array(z.string()),
    notaria: z.array(z.string()),
    anotacion: z.array(z.string()),
  }),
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

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`);

export const formSchema = z.object({
  anoFiltro: z.string(),
  ppu: z.string().trim().min(1, 'Ingrese la patente').pipe(ppuSchema),
  ppuDv: z
    .string()
    .trim()
    .regex(/^[0-9Kk]?$/, 'Dígito no válido'),
  fechaRecepcionBanco: fecha,
  nroOperacion: texto(15),
  observacionEntregaId: z.string(),
  material: texto(128),
  inscripcionOriginal: z.boolean(),
  estadoTransferencia: z.string(),
  fechaIngresoRnvm: fecha,
  estadoId: z.string(),
  comentario: texto(1024),
  fechaSolicitudRnvm: fecha,
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  nroSolicitudRnvm: numero(18),
  folio: numero(18),
  oficina: texto(50),
  observacionesLimbo: z.array(z.string()),
  valorTramita: z.string(),
  valorNotaria: z.string(),
  valorAnotacion: z.string(),
  entregaAlzamiento: z.boolean(),
  oficinaSolicitudMt: texto(20),
  nroSolicitudMt: numero(15),
  fechaSolicitudMt: fecha,
  anotacionMeraTenencia: z.boolean(),
  anotacionProhibiciones: z.boolean(),
  declaracionJurada: z.boolean(),
  mandatoSeguro: z.boolean(),
  copiaContratoLeasing: z.boolean(),
  escrituraAlzamiento: z.boolean(),
  factura: z.boolean(),
  actaEntregaVoluntaria: z.boolean(),
  ordenJudicial: z.boolean(),
});

export const datosEditablesSchema = formSchema.omit({ estadoTransferencia: true });

export type AlzamientoForm = z.input<typeof formSchema>;
export type AlzamientoFormValido = z.output<typeof formSchema>;

/** What the API receives: the form without its read-only fields, with ids as numbers. */
export type DatosAlzamiento = Omit<
  AlzamientoFormValido,
  'anoFiltro' | 'observacionEntregaId' | 'estadoId' | 'observacionesLimbo' | 'estadoTransferencia'
> & {
  anoFiltro: number;
  observacionEntregaId: number | null;
  estadoId: number | null;
  observacionesLimbo: number[];
};
