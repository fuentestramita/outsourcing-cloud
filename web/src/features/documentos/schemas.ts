import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';
import { claveFecha, esFechaValida } from '../../shared/lib/fecha';
import { limpiarRut } from '../../shared/lib/rut';

/** Answer of GET /api/documentos. */
export const documentoListadoSchema = z.object({
  id: z.number(),
  rutCliente: z.string(),
  nroOperacion: z.string(),
  fechaRecepcionBanco: z.string(),
  codigoDespachoCorreo: z.string(),
  claveCorreo: z.string(),
  estadoEntrega: z.boolean(),
  observacion: z.string(),
  chileExpress: z.boolean(),
  pdfDespachoCorreo: z.string().nullable(),
  pdfChileExpress: z.string().nullable(),
  /** Only when the files exist. */
  enlaceDespachoCorreo: enlaceArchivoSchema.nullable(),
  enlaceChileExpress: enlaceArchivoSchema.nullable(),
});

export type DocumentoListado = z.infer<typeof documentoListadoSchema>;

export const paginaDocumentosSchema = z.object({
  items: z.array(documentoListadoSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/** Answer of GET /api/documentos/:id and /buscar. */
export const documentoSchema = z.object({
  id: z.number().nullable(),
  origen: z.string(),
  nroOperacion: z.string(),
  fechaRecepcionBanco: z.string(),
  rutCliente: z.string(),
  razonSocial: z.string(),
  direccion: z.string(),
  numero: z.string(),
  complemento: z.string(),
  comuna: z.string(),
  ciudad: z.string(),
  contacto: z.string(),
  telefono: z.string(),
  email: z.string(),
  contratoLeasing: z.boolean(),
  cuponera: z.boolean(),
  escrituras: z.boolean(),
  modificacion: z.boolean(),
  imprimirParaDespacho: z.boolean(),
  chileExpress: z.boolean(),
  estadoEntrega: z.boolean(),
  observacionCorreoId: z.number().nullable(),
  claveCorreo: z.string(),
  fechaEntregaChilexpress: z.string(),
  codigoDespachoCorreo: z.string(),
  fechaDigitado: z.string(),
  fechaEntrega: z.string(),
  pdfEntrega: z.string().nullable(),
  pdfChileExpress: z.string().nullable(),
});

export type Documento = z.infer<typeof documentoSchema>;

export const observacionesSchema = z.object({
  items: z.array(z.object({ id: z.number(), texto: z.string() })),
});

export const direccionSchema = z.object({
  direccion: z
    .object({
      razonSocial: z.string(),
      direccion: z.string(),
      numero: z.string(),
      complemento: z.string(),
      comuna: z.string(),
      ciudad: z.string(),
    })
    .nullable(),
});

export type DireccionCliente = NonNullable<z.infer<typeof direccionSchema>['direccion']>;

export const asignadosSchema = z.object({ actualizados: z.number() });

/** Same check as the API: format only, records may carry a wrong check digit. */
export const esRutBuscable = (valor: string) => /^\d{6,8}[0-9K]$/.test(limpiarRut(valor));

const rutOpcional = z
  .string()
  .trim()
  .refine((v) => v === '' || esRutBuscable(v), { error: 'RUT no válido (ej.: 12.345.678-5)' });

const fechaOpcional = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), { error: 'Fecha no válida (dd/mm/aaaa)' });

/** Filter form: same limits as the API (api/src/modules/documentos/documentos.schemas.ts). */
export const filtrosSchema = z
  .object({
    nroOperacion: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{0,15}$/, 'Solo letras, números y guion, hasta 15'),
    rut: rutOpcional,
    soloEntregados: z.boolean(),
    desde: fechaOpcional,
    hasta: fechaOpcional,
  })
  .refine(
    (f) =>
      !f.desde ||
      !f.hasta ||
      !esFechaValida(f.desde) ||
      !esFechaValida(f.hasta) ||
      claveFecha(f.desde) <= claveFecha(f.hasta),
    { path: ['hasta'], error: 'Debe ser igual o posterior a la fecha inicial' },
  );

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaDocumentos {
  nroOperacion?: string;
  /** As typed (formatted); the API cleans it. */
  rut?: string;
  soloEntregados?: boolean;
  desde?: string;
  hasta?: string;
  page: number;
  pageSize: number;
}

export const asignarSchema = z.object({
  claveCorreo: z
    .string()
    .trim()
    .min(1, 'Ingrese el código ChileExpress')
    .max(16, 'Máximo 16 caracteres'),
});

export type Asignar = z.infer<typeof asignarSchema>;

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`);

/** Document form: same limits as the API. The read-only fields only travel API → screen. */
export const documentoFormSchema = z.object({
  origen: texto(50),
  nroOperacion: z
    .string()
    .trim()
    .min(1, 'Ingrese el N° de operación')
    .regex(/^[A-Za-z0-9-]{1,12}$/, 'Solo letras, números y guion, hasta 12'),
  fechaRecepcionBanco: fechaOpcional,
  rutCliente: rutOpcional,
  razonSocial: texto(255),
  direccion: texto(255),
  numero: texto(50),
  complemento: texto(50),
  comuna: texto(60),
  ciudad: texto(60),
  contacto: texto(128),
  telefono: texto(60),
  email: texto(128),
  contratoLeasing: z.boolean(),
  cuponera: z.boolean(),
  escrituras: z.boolean(),
  modificacion: z.boolean(),
  imprimirParaDespacho: z.boolean(),
  chileExpress: z.boolean(),
  estadoEntrega: z.boolean(),
  /** '' = no observation; the list values are the ids as text. */
  observacionCorreoId: z.string(),
  claveCorreo: texto(50),
  fechaEntregaChilexpress: fechaOpcional,
  // Read-only, shown as they come from the API.
  codigoDespachoCorreo: z.string(),
  fechaEntrega: z.string(),
});

export type DocumentoForm = z.infer<typeof documentoFormSchema>;

/** The form fields the API stores, except the observation (sent as a number). */
export const datosEditablesSchema = documentoFormSchema.omit({
  observacionCorreoId: true,
  codigoDespachoCorreo: true,
  fechaEntrega: true,
});

/** Body of POST and PUT /api/documentos. */
export type DatosDocumento = z.infer<typeof datosEditablesSchema> & {
  observacionCorreoId: number | null;
};
