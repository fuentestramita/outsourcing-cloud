import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';
import { ppuSchema } from '../formulario-producto/comun';

export const reingresoSchema = z.object({
  id: z.number().nullable(),
  anoFiltro: z.number(),
  nroOperacion: z.string(),
  ppu: z.string(),
  ppuDv: z.string(),
  origen: z.string(),
  rutPropietario: z.string(),
  razonSocialPropietario: z.string(),
  tituloMeraTenenciaId: z.number().nullable(),
  calidadMeroTenedorId: z.number().nullable(),
  rutMeroTenedor: z.string(),
  rutSolicitante: z.string(),
  telefonoSolicitante: z.string(),
  tipoDocumentoId: z.number().nullable(),
  naturalezaDocumentoId: z.number().nullable(),
  nroDocumento: z.string(),
  fechaDocumento: z.string(),
  lugarDocumentoId: z.number().nullable(),
  notarioId: z.number().nullable(),
  tribunal: z.string(),
  anoCausa: z.string(),
  fechaIngresoRnvm: z.string(),
  folio: z.string(),
  estadoId: z.number().nullable(),
  anulaEnvioRegistro: z.boolean(),
  fechaAnotacion: z.string(),
  fechaRecepcionBanco: z.string(),
  observaciones: z.string(),
  pdf: z.string(),
  correlativo: z.string(),
  fechaDigitado: z.string(),
  observacionesLimbo: z.array(z.number()),
  enviarRegistro: z.boolean(),
});

export type ReingresoMeraTenencia = z.infer<typeof reingresoSchema>;

export const busquedaSchema = z.object({
  reingreso: reingresoSchema.nullable(),
  desdeTransferencia: z.boolean(),
  productos: z.array(z.string()),
});

const opciones = z.array(z.object({ id: z.number(), nombre: z.string() }));

export const catalogosSchema = z.object({
  titulos: opciones,
  calidades: opciones,
  tiposDocumento: opciones,
  naturalezas: opciones,
  notarios: opciones,
  ciudades: opciones,
  estados: opciones,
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

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`);

export const formSchema = z.object({
  anoFiltro: z.string(),
  nroOperacion: texto(15),
  ppu: z.string().trim().min(1, 'Ingrese la patente').pipe(ppuSchema),
  ppuDv: z
    .string()
    .trim()
    .regex(/^[0-9Kk]?$/, 'Dígito no válido'),
  origen: texto(10),
  rutPropietario: texto(13),
  razonSocialPropietario: texto(255),
  tituloMeraTenenciaId: z.string(),
  calidadMeroTenedorId: z.string(),
  rutMeroTenedor: texto(13),
  rutSolicitante: texto(13),
  telefonoSolicitante: texto(20),
  tipoDocumentoId: z.string(),
  naturalezaDocumentoId: z.string(),
  nroDocumento: numero(15),
  fechaDocumento: fecha,
  lugarDocumentoId: z.string(),
  notarioId: z.string(),
  tribunal: z.string(),
  anoCausa: z.string(),
  fechaIngresoRnvm: fecha,
  folio: numero(10),
  estadoId: z.string(),
  anulaEnvioRegistro: z.boolean(),
  fechaAnotacion: fecha,
  fechaRecepcionBanco: fecha,
  observaciones: texto(1024),
  correlativo: numero(9),
  fechaDigitado: z.string(),
  observacionesLimbo: z.array(z.string()),
  enviarRegistro: z.boolean(),
});

/** The fields the API receives: without the read-only ones, which it keeps or computes. */
export const datosEditablesSchema = formSchema.omit({
  tribunal: true,
  anoCausa: true,
  fechaDigitado: true,
});

export type ReingresoForm = z.input<typeof formSchema>;
export type ReingresoFormValido = z.output<typeof formSchema>;

type Ids =
  | 'anoFiltro'
  | 'tituloMeraTenenciaId'
  | 'calidadMeroTenedorId'
  | 'tipoDocumentoId'
  | 'naturalezaDocumentoId'
  | 'lugarDocumentoId'
  | 'notarioId'
  | 'estadoId';

/** What the API receives: the editable fields, with ids as numbers. */
export type DatosReingresoMeraTenencia = Omit<
  z.output<typeof datosEditablesSchema>,
  Ids | 'observacionesLimbo'
> & { anoFiltro: number; observacionesLimbo: number[] } & Record<
    Exclude<Ids, 'anoFiltro'>,
    number | null
  >;
