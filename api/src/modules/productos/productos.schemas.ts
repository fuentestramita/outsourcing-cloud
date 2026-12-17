import { z } from 'zod';
import { claveFecha, fechaSchema } from '../../shared/fecha.js';
import { limpiarRut } from '../../shared/rut.js';

/** Products of the lstProductos.asp filter ("Transferencia A BANCO" is commented out there). */
export const PRODUCTOS_LISTADO = ['P', 'T', 'M', 'R', 'A', 'D', 'C'] as const;
export type ProductoListado = (typeof PRODUCTOS_LISTADO)[number];
export const DESPACHO_CORREO = 'C';

/** First year of the "Año proceso" list (year+1 down to 2008, as the ASP). */
export const PRIMER_ANO = 2008;
export const TODOS = 'todos';
/** Rows per page of the ASP; also the most accepted. */
export const PAGE_SIZE_ASP = 120;
/** Records per "Eliminar marcados" request (the list shows one page). */
export const MAX_ELIMINAR = PAGE_SIZE_ASP;

const ultimoAno = () => new Date().getFullYear() + 1;
const SI_NO = z
  .enum(['true', 'false'], { error: 'Valor no válido' })
  .transform((v) => v === 'true')
  .default(false);

/** Comma separated list of whole numbers ("2025,2026"), or "todos". */
function lista(nombre: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .refine((v) => v === TODOS || /^\d{1,18}(,\d{1,18}){0,49}$/.test(v), `${nombre} no válido`)
    .transform((v) => (v === TODOS ? TODOS : [...new Set(v.split(',').map(Number))]))
    .refine((v) => v === TODOS || v.every((n) => n >= min && n <= max), `${nombre} no válido`);
}

/** RUT checked for format only and stored as the ASP stores it: "12345678-5". */
const rut = z
  .string()
  .trim()
  .transform(limpiarRut)
  .refine((v) => /^\d{6,8}[0-9K]$/.test(v), 'RUT no válido (ej.: 12.345.678-5)')
  .transform((v) => `${v.slice(0, -1)}-${v.slice(-1)}`);

const correlativo = z.coerce
  .number({ error: 'Ingrese un número' })
  .int('Ingrese un número entero')
  .min(1, 'Debe ser mayor que 0')
  .max(99_999, 'Máximo 5 dígitos');

const texto = (max: number, regex?: RegExp, mensaje?: string) => {
  const base = z
    .string()
    .trim()
    .min(1)
    .max(max, `Máximo ${String(max)} caracteres`);
  return regex ? base.regex(regex, mensaje) : base;
};

const filtrosBase = z.object({
  producto: z.enum(PRODUCTOS_LISTADO, { error: 'Producto no válido' }).optional(),
  soloAlerta: SI_NO,
  // As the ASP: the current year unless other years (or all) are chosen.
  anos: lista('Año', PRIMER_ANO, ultimoAno()).default(() => [new Date().getFullYear()]),
  ppu: texto(8, /^[A-Za-z0-9]+$/, 'Solo letras y números, hasta 8')
    .transform((v) => v.toUpperCase())
    .optional(),
  nroOperacion: texto(15, /^[A-Za-z0-9-]+$/, 'Solo letras, números y guion, hasta 15').optional(),
  tag: SI_NO,
  digitacionDesde: fechaSchema.optional(),
  digitacionHasta: fechaSchema.optional(),
  recepcionDesde: fechaSchema.optional(),
  recepcionHasta: fechaSchema.optional(),
  ingresoRnvmDesde: fechaSchema.optional(),
  ingresoRnvmHasta: fechaSchema.optional(),
  cargaBancoDesde: fechaSchema.optional(),
  cargaBancoHasta: fechaSchema.optional(),
  correlativoDesde: correlativo.optional(),
  correlativoHasta: correlativo.optional(),
  rut: rut.optional(),
  correlativoCarga: z.coerce.number().int().min(1).max(6).optional(),
  nroDocumento: z
    .string()
    .trim()
    .regex(/^\d{1,10}$/, 'Solo números, hasta 10 dígitos')
    .transform(Number)
    .optional(),
  estados: lista('Estado', 1, 999_999_999).default(TODOS),
  origen: texto(50).optional(),
  sla: texto(10).optional(),
  solicitaDespacho: SI_NO,
  chkRut: SI_NO,
  chkEc: SI_NO,
  chkF88: SI_NO,
});

export type FiltrosProducto = z.output<typeof filtrosBase>;

type Rango = [desde: keyof FiltrosProducto, hasta: keyof FiltrosProducto];
const RANGOS_FECHA: Rango[] = [
  ['digitacionDesde', 'digitacionHasta'],
  ['recepcionDesde', 'recepcionHasta'],
  ['ingresoRnvmDesde', 'ingresoRnvmHasta'],
  ['cargaBancoDesde', 'cargaBancoHasta'],
];

/** Range and Despacho Correo rules, shared by every schema that carries the filters. */
function conReglas<T extends z.ZodType<FiltrosProducto>>(schema: T) {
  return schema.superRefine((q, ctx) => {
    for (const [desde, hasta] of RANGOS_FECHA) {
      const d = q[desde];
      const h = q[hasta];
      if (typeof d === 'string' && typeof h === 'string' && claveFecha(d) > claveFecha(h)) {
        ctx.addIssue({
          code: 'custom',
          path: [hasta],
          message: 'Debe ser igual o posterior a la fecha inicial',
        });
      }
      // As the ASP, "hasta" alone does nothing; it needs its "desde".
      if (d === undefined && h !== undefined) {
        ctx.addIssue({ code: 'custom', path: [desde], message: 'Ingrese la fecha inicial' });
      }
    }
    if (
      q.correlativoDesde !== undefined &&
      q.correlativoHasta !== undefined &&
      q.correlativoDesde > q.correlativoHasta
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoHasta'],
        message: 'Debe ser mayor o igual que el correlativo inicial',
      });
    }
    // The Despacho Correo procedure takes a single year and a single state.
    if (q.producto === DESPACHO_CORREO) {
      if (q.anos !== TODOS && q.anos.length > 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['anos'],
          message: 'Despacho Correo admite un solo año o Todos',
        });
      }
      if (q.estados !== TODOS && q.estados.length > 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['estados'],
          message: 'Despacho Correo admite un solo estado',
        });
      }
    }
  });
}

export const filtrosSchema = conReglas(filtrosBase);

export const listaSchemas = {
  query: conReglas(
    filtrosBase.extend({
      page: z.coerce.number().int().min(1).max(100_000).default(1),
      pageSize: z.coerce.number().int().min(10).max(PAGE_SIZE_ASP).default(PAGE_SIZE_ASP),
    }),
  ),
};
export type ListaProductosQuery = z.output<typeof listaSchemas.query>;

export const excelSchemas = { query: filtrosSchema };

/** "Exportar PRETT a Excel": the ASP shows it only when the Origen filter is filled. */
export const prettSchemas = {
  query: filtrosSchema.refine((q) => q.origen !== undefined && q.producto !== DESPACHO_CORREO, {
    path: ['origen'],
    error: 'Ingrese el Origen para exportar PRETT',
  }),
};

/**
 * "Etiquetas" (EtiquetasExcel.asp → spGetLabelExcel): the procedure takes the product, one delivery
 * number (or all) and one year.
 */
export const etiquetasSchemas = {
  query: filtrosSchema.superRefine((q, ctx) => {
    if (q.anos === TODOS || q.anos.length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['anos'],
        message: 'Elija un solo año para las etiquetas',
      });
    }
  }),
};

export const eliminarSchemas = {
  body: z
    .object({
      ids: z
        .array(z.number().int().positive().max(999_999_999_999))
        .min(1, 'Marque al menos un registro')
        .max(MAX_ELIMINAR, `Máximo ${String(MAX_ELIMINAR)} registros`)
        .refine((ids) => new Set(ids).size === ids.length, 'Registros repetidos'),
    })
    .strict(),
};

/** Value of "Asignar Año Filtro": keep it, all (-1, stored as is) or a year. */
export const MANTENER = 'mantener';

const asignacion = z
  .object({
    fechaIngresoRnvm: z.boolean().default(false),
    fechaAnotacion: z.boolean().default(false),
    anoFiltro: z
      .union([
        z.literal(MANTENER),
        z.literal(TODOS),
        z.number().int().min(PRIMER_ANO).max(ultimoAno()),
      ])
      .default(MANTENER),
    origen: z.string().trim().max(20, 'Máximo 20 caracteres').default(''),
    asignaFolio: z.boolean().default(false),
    folio: z
      .string()
      .trim()
      .regex(/^\d{0,16}$/, 'Solo números, hasta 16 dígitos')
      .default('')
      .transform((v) => (v === '' ? null : Number(v))),
    asignaOficina: z.boolean().default(false),
    oficina: z.string().trim().max(50, 'Máximo 50 caracteres').default(''),
    observaciones: z.string().trim().max(20, 'Máximo 20 caracteres').default(''),
    reenviarLimbo: z.boolean().default(false),
    correlativoEntrega: z
      .string()
      .trim()
      .regex(/^\d{0,9}$/, 'Solo números')
      .default('')
      .transform((v) => (v === '' ? 0 : Number(v))),
    enviarRegistro: z.boolean().default(false),
    estado: z.number().int().positive().nullable().default(null),
    claveCorreo: z.string().trim().max(20, 'Máximo 20 caracteres').default(''),
    sla: z.string().trim().max(10, 'Máximo 10 caracteres').default(''),
  })
  .strict();

export type DatosAsignacion = z.output<typeof asignacion>;

/** The filters are the ones of the list the user is seeing: every row it shows is updated. */
export const asignarSchemas = {
  body: z
    .object({ filtros: filtrosSchema, datos: asignacion })
    .strict()
    .refine((b) => b.filtros.producto !== DESPACHO_CORREO, {
      path: ['filtros', 'producto'],
      error: 'Despacho Correo no admite asignación automática',
    }),
};
