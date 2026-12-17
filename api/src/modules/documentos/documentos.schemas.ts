import { z } from 'zod';
import { claveFecha, fechaSchema } from '../../shared/fecha.js';
import { limpiarRut } from '../../shared/rut.js';

/** Most rows the procedure returns per page in the list. */
export const MAX_PAGE_SIZE = 100;
/** Documents per "Asignar" request (the list shows at most one page). */
export const MAX_ASIGNAR = MAX_PAGE_SIZE;

/**
 * RUT checked for format only (records typed with a wrong check digit must still be found), stored
 * as the ASP stores it: without dots, with dash ("12345678-5").
 */
const rut = z
  .string()
  .trim()
  .transform(limpiarRut)
  .refine((valor) => /^\d{6,8}[0-9K]$/.test(valor), 'RUT no válido (ej.: 12.345.678-5)')
  .transform((valor) => `${valor.slice(0, -1)}-${valor.slice(-1)}`);

const nroOperacion = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{1,15}$/, 'Solo letras, números y guion, hasta 15');

const filtros = z.object({
  nroOperacion: nroOperacion.optional(),
  rut: rut.optional(),
  soloEntregados: z
    .enum(['true', 'false'], { error: 'Valor no válido' })
    .transform((v) => v === 'true')
    .default(false),
  desde: fechaSchema.optional(),
  hasta: fechaSchema.optional(),
});

const rangoValido = (q: { desde?: string | undefined; hasta?: string | undefined }) =>
  !q.desde || !q.hasta || claveFecha(q.desde) <= claveFecha(q.hasta);
const errorRango = { path: ['hasta'], error: 'Debe ser igual o posterior a la fecha inicial' };

export const listaSchemas = {
  query: filtros
    .extend({
      page: z.coerce.number().int().min(1).max(100_000).default(1),
      pageSize: z.coerce.number().int().min(10).max(MAX_PAGE_SIZE).default(50),
    })
    .refine(rangoValido, errorRango),
};

export const excelSchemas = { query: filtros.refine(rangoValido, errorRango) };

export type FiltrosDocumentos = z.output<typeof filtros>;
export type ListaDocumentosQuery = z.output<typeof listaSchemas.query>;

export const idSchemas = {
  params: z.object({ id: z.coerce.number().int().positive().max(999_999_999_999) }),
};

export const buscarSchemas = {
  query: z.object({ nroOperacion: nroOperacion }),
};

export const direccionSchemas = {
  query: z.object({ rut }),
};

export const asignarSchemas = {
  body: z
    .object({
      ids: z
        .array(z.number().int().positive().max(999_999_999_999))
        .min(1, 'Seleccione al menos un documento')
        .max(MAX_ASIGNAR, `Máximo ${String(MAX_ASIGNAR)} documentos`)
        .refine((ids) => new Set(ids).size === ids.length, 'Documentos repetidos'),
      claveCorreo: z
        .string({ error: 'Ingrese el código ChileExpress' })
        .trim()
        .min(1, 'Ingrese el código ChileExpress')
        .max(16, 'Máximo 16 caracteres'),
    })
    .strict(),
};

/** Optional text: '' when empty. `max` is the procedure's parameter size. */
const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`)
    .default('');

const fechaOpcional = z.union([z.literal(''), fechaSchema]).default('');

const datos = z
  .object({
    origen: texto(50),
    // spInsertDocumento takes varchar(12): a longer value would be cut.
    nroOperacion: z
      .string({ error: 'Ingrese el N° de operación' })
      .trim()
      .min(1, 'Ingrese el N° de operación')
      .regex(/^[A-Za-z0-9-]{1,12}$/, 'Solo letras, números y guion, hasta 12'),
    fechaRecepcionBanco: fechaOpcional,
    rutCliente: z.union([z.literal(''), rut]).default(''),
    razonSocial: texto(255),
    direccion: texto(255),
    numero: texto(50),
    complemento: texto(50),
    comuna: texto(60),
    ciudad: texto(60),
    contacto: texto(128),
    telefono: texto(60),
    email: texto(128),
    contratoLeasing: z.boolean().default(false),
    cuponera: z.boolean().default(false),
    escrituras: z.boolean().default(false),
    modificacion: z.boolean().default(false),
    imprimirParaDespacho: z.boolean().default(false),
    chileExpress: z.boolean().default(false),
    estadoEntrega: z.boolean().default(false),
    observacionCorreoId: z.number().int().min(0).max(32_767).nullable().default(null),
    claveCorreo: texto(50),
    fechaEntregaChilexpress: fechaOpcional,
  })
  .strict();

export type DatosDocumento = z.output<typeof datos>;

export const crearSchemas = { body: datos };
export const modificarSchemas = { ...idSchemas, body: datos };
