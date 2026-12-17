import { z } from 'zod';
import { claveFecha, fechaSchema } from '../../shared/fecha.js';

/** Products offered by the ASP filter; empty = all products (shown as Transferencia). */
export const PRODUCTOS_CONTROL_PAGO = ['P', 'T', 'M', 'R', 'A', 'D'] as const;
export type ProductoControlPago = (typeof PRODUCTOS_CONTROL_PAGO)[number];

/** First year offered by the ASP filter. */
export const PRIMER_ANO = 2008;
export const TODOS_LOS_ANOS = 'todos';
/** Most rows per page in the list. */
export const MAX_PAGE_SIZE = 100;

const correlativo = z.coerce
  .number({ error: 'Ingrese un número' })
  .int('Ingrese un número entero')
  .min(1, 'Debe ser mayor que 0')
  .max(99_999, 'Máximo 5 dígitos');

const ano = z.union([
  z.literal(TODOS_LOS_ANOS),
  z.coerce
    .number({ error: 'Año no válido' })
    .int('Año no válido')
    .min(PRIMER_ANO, 'Año no válido')
    .max(new Date().getFullYear() + 1, 'Año no válido'),
]);

const filtrosBase = z.object({
  producto: z.enum(PRODUCTOS_CONTROL_PAGO, { error: 'Producto no válido' }).optional(),
  // As the ASP: the current year unless another one (or all) is chosen.
  ano: ano.default(() => new Date().getFullYear()),
  ppu: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,8}$/, 'Solo letras y números, hasta 8')
    .optional(),
  nroOperacion: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,15}$/, 'Solo letras, números y guion, hasta 15')
    .optional(),
  recepcionDesde: fechaSchema.optional(),
  recepcionHasta: fechaSchema.optional(),
  correlativoDesde: correlativo.optional(),
  correlativoHasta: correlativo.optional(),
  entregaDesde: fechaSchema.optional(),
  entregaHasta: fechaSchema.optional(),
});

type Opcional<T> = T | undefined;
interface Rangos {
  recepcionDesde?: Opcional<string>;
  recepcionHasta?: Opcional<string>;
  correlativoDesde?: Opcional<number>;
  correlativoHasta?: Opcional<number>;
  entregaDesde?: Opcional<string>;
  entregaHasta?: Opcional<string>;
}

const fechaEnOrden = (desde: Opcional<string>, hasta: Opcional<string>) =>
  !desde || !hasta || claveFecha(desde) <= claveFecha(hasta);
const DESPUES_DE_FECHA = 'Debe ser igual o posterior a la fecha inicial';

/** Each "hasta" must not be before its "desde". */
function conRangos<T extends z.ZodType<Rangos>>(schema: T) {
  return schema
    .refine((q) => fechaEnOrden(q.recepcionDesde, q.recepcionHasta), {
      path: ['recepcionHasta'],
      error: DESPUES_DE_FECHA,
    })
    .refine(
      (q) =>
        q.correlativoDesde === undefined ||
        q.correlativoHasta === undefined ||
        q.correlativoDesde <= q.correlativoHasta,
      { path: ['correlativoHasta'], error: 'Debe ser mayor o igual que el N° inicial' },
    )
    .refine((q) => fechaEnOrden(q.entregaDesde, q.entregaHasta), {
      path: ['entregaHasta'],
      error: DESPUES_DE_FECHA,
    });
}

const filtros = conRangos(filtrosBase);
export type FiltrosControlPago = z.output<typeof filtrosBase>;

export const listaSchemas = {
  query: conRangos(
    filtrosBase.extend({
      page: z.coerce.number().int().min(1).max(100_000).default(1),
      pageSize: z.coerce.number().int().min(10).max(MAX_PAGE_SIZE).default(50),
    }),
  ),
};

export type ListaControlPagoQuery = z.output<typeof listaSchemas.query>;

export const MODOS_EXCEL = ['reembolso', 'cobros'] as const;
export type ModoExcel = (typeof MODOS_EXCEL)[number];

export const excelSchemas = {
  params: z.object({ modo: z.enum(MODOS_EXCEL) }),
  query: filtros,
};

/** Whole number of up to 10 digits (decimal(10,0) in the procedures); null when empty. */
const numeroDocumento = z
  .string()
  .trim()
  .regex(/^\d{0,10}$/, 'Solo números, hasta 10 dígitos')
  .default('')
  .transform((v) => (v === '' ? null : Number(v)));

/** Amount (decimal(12,2)); null when empty. */
const monto = z
  .number({ error: 'Ingrese un monto' })
  .min(0, 'No puede ser negativo')
  .max(9_999_999_999.99, 'Monto demasiado grande')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Máximo 2 decimales')
  .nullable()
  .default(null);

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`)
    .default('');

const fechaOpcional = z.union([z.literal(''), fechaSchema]).default('');

const ALGUN_DATO = 'Ingrese al menos un dato para asignar';

const reembolso = z
  .object({
    nroDocto: numeroDocumento,
    periodoEntrega: texto(20),
    fechaDeposito: fechaOpcional,
    monto,
  })
  .strict()
  .refine(
    (d) =>
      d.nroDocto !== null || d.periodoEntrega !== '' || d.fechaDeposito !== '' || d.monto !== null,
    { path: ['nroDocto'], error: ALGUN_DATO },
  );

const cobro = z
  .object({
    nroFactura: numeroDocumento,
    periodoEntrega: texto(10),
    nroDoctoPago: numeroDocumento,
    fechaDeposito: fechaOpcional,
    monto,
  })
  .strict()
  .refine(
    (d) =>
      d.nroFactura !== null ||
      d.periodoEntrega !== '' ||
      d.nroDoctoPago !== null ||
      d.fechaDeposito !== '' ||
      d.monto !== null,
    { path: ['nroFactura'], error: ALGUN_DATO },
  );

export type DatosReembolso = z.output<typeof reembolso>;
export type DatosCobro = z.output<typeof cobro>;

/** The filters are the ones of the list the user is seeing: every row it shows is updated. */
export const reembolsoSchemas = {
  body: z.object({ filtros, datos: reembolso }).strict(),
};

export const cobrosSchemas = {
  body: z.object({ filtros, datos: cobro }).strict(),
};
