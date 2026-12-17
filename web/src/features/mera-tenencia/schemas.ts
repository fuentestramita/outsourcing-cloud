import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';
import { digitoVerificadorPpu } from '../../shared/lib/ppu';
import { ppuSchema } from '../formulario-producto/comun';

export const meraTenenciaSchema = z.object({
  id: z.number().nullable(),
  anoFiltro: z.number(),
  nroOperacion: z.string(),
  ppu: z.string(),
  ppuDv: z.string(),
  origen: z.string(),
  estadoPrimera: z.string(),
  nroBienes: z.string(),
  nroSolicitud: z.string(),
  nroDocumento: z.string(),
  fechaSolicitud: z.string(),
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  fechaDocumento: z.string(),
  rutPropietario: z.string(),
  razonSocialPropietario: z.string(),
  lugarDocumentoId: z.number().nullable(),
  notarioId: z.number().nullable(),
  tribunal: z.string(),
  anoCausa: z.string(),
  valorTramita: z.string(),
  valorNotaria: z.string(),
  valorAnotacion: z.string(),
  tituloMeraTenenciaId: z.number().nullable(),
  calidadMeroTenedorId: z.number().nullable(),
  razonSocialMeroTenedor: z.string(),
  rutMeroTenedor: z.string(),
  rutSolicitante: z.string(),
  telefonoSolicitante: z.string(),
  tipoDocumentoId: z.number().nullable(),
  naturalezaDocumentoId: z.number().nullable(),
  fechaIngresoRnvm: z.string(),
  folio: z.string(),
  estadoId: z.number().nullable(),
  anulaEnvioRegistro: z.boolean(),
  fechaAnotacion: z.string(),
  fechaRecepcionBanco: z.string(),
  observaciones: z.string(),
  pdf: z.string(),
  pdfContrato: z.string(),
  correlativo: z.string(),
  fechaDigitado: z.string(),
  observacionesLimbo: z.array(z.number()),
  enviarRegistro: z.boolean(),
});

export type MeraTenencia = z.infer<typeof meraTenenciaSchema>;

export const busquedaSchema = z.object({
  meraTenencia: meraTenenciaSchema.nullable(),
  desdePrimera: z.boolean(),
  productos: z.array(z.string()),
});

export const ppuContratoSchema = z.object({
  ppu: z.string(),
  ppuDv: z.string(),
  estadoPrimera: z.string(),
  estadoMeraTenencia: z.string(),
  existe: z.boolean(),
});

export type PpuContrato = z.infer<typeof ppuContratoSchema>;

export const contratoSchema = z.object({
  plantilla: meraTenenciaSchema,
  ppus: z.array(ppuContratoSchema),
});

export type BusquedaContrato = z.infer<typeof contratoSchema>;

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

const ppuDv = z
  .string()
  .trim()
  .regex(/^[0-9Kk]?$/, 'Dígito no válido');

/** An optional plate of the contract list: '' = row left empty. */
const ppuOpcional = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.union([z.literal(''), ppuSchema]));

const camposComunes = {
  anoFiltro: z.string(),
  nroOperacion: texto(15),
  origen: texto(10),
  estadoPrimera: z.string(),
  nroBienes: numero(4),
  nroSolicitud: numero(15),
  nroDocumento: numero(15),
  fechaSolicitud: fecha,
  chkRut: z.boolean(),
  chkEc: z.boolean(),
  fechaDocumento: fecha,
  rutPropietario: texto(13),
  razonSocialPropietario: texto(255),
  lugarDocumentoId: z.string(),
  notarioId: z.string(),
  tribunal: texto(50),
  anoCausa: numero(4),
  valorTramita: z.string(),
  valorNotaria: z.string(),
  valorAnotacion: z.string(),
  tituloMeraTenenciaId: z.string(),
  calidadMeroTenedorId: z.string(),
  razonSocialMeroTenedor: texto(255),
  rutMeroTenedor: texto(13),
  rutSolicitante: texto(13),
  telefonoSolicitante: texto(20),
  tipoDocumentoId: z.string(),
  naturalezaDocumentoId: z.string(),
  fechaIngresoRnvm: z.string(),
  folio: numero(10),
  estadoId: z.string(),
  anulaEnvioRegistro: z.boolean(),
  fechaAnotacion: z.string(),
  fechaRecepcionBanco: fecha,
  observaciones: texto(1024),
  correlativo: numero(9),
  fechaDigitado: z.string(),
  observacionesLimbo: z.array(z.string()),
  enviarRegistro: z.boolean(),
};

/** Rows of the contract: those with a plate are marked "Asignar"; the others get one typed. */
const filaContrato = z.object({ asignar: z.boolean(), ppu: ppuOpcional });
/** Extra rows typed under the list of the contract (the ASP had 61 empty ones). */
const filaNueva = z.object({ ppu: ppuOpcional, dv: ppuDv });

export const formSchema = z
  .object({
    ...camposComunes,
    /** Patente: required in the form of one plate, unused in "Crear Mera Tenencias". */
    ppu: z.string(),
    ppuDv,
    contrato: z.array(filaContrato),
    nuevas: z.array(filaNueva),
  })
  .superRefine((v, ctx) => {
    v.nuevas.forEach((n, i) => {
      if (n.ppu !== '' && n.dv !== '' && digitoVerificadorPpu(n.ppu) !== n.dv.toUpperCase()) {
        ctx.addIssue({
          code: 'custom',
          path: ['nuevas', i, 'dv'],
          message: 'Digito Verificador Invalido',
        });
      }
    });
  });

/** The form of one plate: the Patente is required. */
export const formPpuSchema = formSchema.superRefine((v, ctx) => {
  const ppu = ppuSchema.safeParse(v.ppu);
  if (v.ppu.trim() === '') {
    ctx.addIssue({ code: 'custom', path: ['ppu'], message: 'Ingrese la patente' });
  } else if (!ppu.success) {
    ctx.addIssue({
      code: 'custom',
      path: ['ppu'],
      message: ppu.error.issues[0]?.message ?? 'Patente no válida',
    });
  }
});

export type MeraTenenciaForm = z.input<typeof formSchema>;
export type MeraTenenciaFormValido = z.output<typeof formSchema>;

type Ids =
  | 'tituloMeraTenenciaId'
  | 'calidadMeroTenedorId'
  | 'tipoDocumentoId'
  | 'naturalezaDocumentoId'
  | 'lugarDocumentoId'
  | 'notarioId'
  | 'estadoId';

type Excluidos =
  | Ids
  | 'anoFiltro'
  | 'observacionesLimbo'
  | 'estadoPrimera'
  | 'fechaIngresoRnvm'
  | 'fechaAnotacion'
  | 'fechaDigitado'
  | 'contrato'
  | 'nuevas';

/** What the API receives: the editable fields, with ids as numbers. */
export type DatosMeraTenencia = Omit<MeraTenenciaFormValido, Excluidos> & {
  anoFiltro: number;
  observacionesLimbo: number[];
} & Record<Ids, number | null>;

export type PlantillaContrato = Omit<DatosMeraTenencia, 'ppu' | 'ppuDv'>;

export interface CrearContrato {
  datos: PlantillaContrato;
  asignar: string[];
  nuevas: { ppu: string; dv: string }[];
}
