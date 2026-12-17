import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';
import { claveFecha, esFechaValida } from '../../shared/lib/fecha';

/** Products of the ASP filter; '' = all products, shown with the Transferencia columns. */
export const PRODUCTOS_CONTROL_PAGO = {
  P: 'Primera Inscripción',
  T: 'Transferencia',
  M: 'Mera Tenencia',
  R: 'Reingreso',
  A: 'Alzamiento',
  D: 'Reingreso MT',
} as const;

export type Vista = keyof typeof PRODUCTOS_CONTROL_PAGO;

export const esVista = (valor: unknown): valor is Vista =>
  typeof valor === 'string' && valor in PRODUCTOS_CONTROL_PAGO;

export const TODOS_LOS_ANOS = 'todos';

const numero = z.number().nullable();

/** Answer of GET /api/control-pagos. */
export const controlPagoSchema = z.object({
  id: z.number(),
  origen: z.string(),
  fechaRecepcionBanco: z.string(),
  fechaCarga: z.string(),
  tipoProducto: z.string(),
  nroOperacion: z.string(),
  material: z.string(),
  ppu: z.string(),
  rut: z.string(),
  estado: z.string(),
  folio: numero,
  pdf: z.string().nullable(),
  /** Only when the file exists. */
  enlacePdf: enlaceArchivoSchema.nullable(),
  nroDoctoReembolso: numero,
  periodoEntregaReembolso: z.string(),
  fechaDepositoReembolso: z.string(),
  montoReembolso: numero,
  nroFacturaCobro: numero,
  periodoEntregaCobro: z.string(),
  nroDoctoPagoCobro: z.string(),
  fechaDepositoCobro: z.string(),
  montoFacturaCobro: numero,
  valorServicio: numero,
  valorInscripcion: numero,
  valorTransferencia: numero,
  valorNotaria: numero,
  valorCav: numero,
  valorCorreo: numero,
  valorTgr: numero,
  valorAnotacion: numero,
});

export type ControlPago = z.infer<typeof controlPagoSchema>;

export const paginaControlPagosSchema = z.object({
  vista: z.enum(['P', 'T', 'M', 'R', 'A', 'D']),
  items: z.array(controlPagoSchema),
  total: z.number(),
  totalReembolso: z.number(),
  totalServicios: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export type PaginaControlPagos = z.infer<typeof paginaControlPagosSchema>;

export const asignadosSchema = z.object({ asignados: z.number() });

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), { error: 'Fecha no válida (dd/mm/aaaa)' });

const correlativo = z
  .string()
  .trim()
  .regex(/^\d{0,5}$/, 'Solo números, hasta 5 dígitos')
  .refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0');

const fechasEnOrden = (desde: string, hasta: string) =>
  !desde ||
  !hasta ||
  !esFechaValida(desde) ||
  !esFechaValida(hasta) ||
  claveFecha(desde) <= claveFecha(hasta);
const DESPUES_DE_FECHA = 'Debe ser igual o posterior a la fecha inicial';

/** Filter form: same limits as the API (api/src/modules/control-pagos/*.schemas.ts). */
export const filtrosSchema = z
  .object({
    producto: z.string(),
    ano: z.string().min(1, 'Seleccione un año'),
    ppu: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9]{0,8}$/, 'Solo letras y números, hasta 8'),
    nroOperacion: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{0,15}$/, 'Solo letras, números y guion, hasta 15'),
    recepcionDesde: fecha,
    recepcionHasta: fecha,
    correlativoDesde: correlativo,
    correlativoHasta: correlativo,
    entregaDesde: fecha,
    entregaHasta: fecha,
  })
  .refine((f) => fechasEnOrden(f.recepcionDesde, f.recepcionHasta), {
    path: ['recepcionHasta'],
    error: DESPUES_DE_FECHA,
  })
  .refine(
    (f) =>
      !f.correlativoDesde ||
      !f.correlativoHasta ||
      Number(f.correlativoDesde) <= Number(f.correlativoHasta),
    { path: ['correlativoHasta'], error: 'Debe ser mayor o igual que el N° inicial' },
  )
  .refine((f) => fechasEnOrden(f.entregaDesde, f.entregaHasta), {
    path: ['entregaHasta'],
    error: DESPUES_DE_FECHA,
  });

export type Filtros = z.infer<typeof filtrosSchema>;

/** Filters as the API takes them; they live in the URL. */
export interface FiltrosControlPago {
  producto?: Vista;
  /** A year or TODOS_LOS_ANOS. */
  ano: number | typeof TODOS_LOS_ANOS;
  ppu?: string;
  nroOperacion?: string;
  recepcionDesde?: string;
  recepcionHasta?: string;
  correlativoDesde?: number;
  correlativoHasta?: number;
  entregaDesde?: string;
  entregaHasta?: string;
}

export interface ConsultaControlPagos extends FiltrosControlPago {
  page: number;
  pageSize: number;
}

const documento = z
  .string()
  .trim()
  .regex(/^\d{0,10}$/, 'Solo números, hasta 10 dígitos');

const monto = z
  .string()
  .trim()
  .regex(/^(\d{1,10}([.,]\d{1,2})?)?$/, 'Monto no válido (hasta 2 decimales)');

const ALGUN_DATO = 'Ingrese al menos un dato para asignar';

/** "Asignar reembolso de gastos" (same limits as the API). */
export const reembolsoSchema = z
  .object({
    nroDocto: documento,
    periodoEntrega: z.string().trim().max(20, 'Máximo 20 caracteres'),
    fechaDeposito: fecha,
    monto,
  })
  .refine((d) => d.nroDocto || d.periodoEntrega || d.fechaDeposito || d.monto, {
    path: ['nroDocto'],
    error: ALGUN_DATO,
  });

export type Reembolso = z.infer<typeof reembolsoSchema>;

/** "Asignar cobro de servicios" (same limits as the API). */
export const cobroSchema = z
  .object({
    nroFactura: documento,
    periodoEntrega: z.string().trim().max(10, 'Máximo 10 caracteres'),
    nroDoctoPago: documento,
    fechaDeposito: fecha,
    monto,
  })
  .refine((d) => d.nroFactura || d.periodoEntrega || d.nroDoctoPago || d.fechaDeposito || d.monto, {
    path: ['nroFactura'],
    error: ALGUN_DATO,
  });

export type Cobro = z.infer<typeof cobroSchema>;

/** Amount typed with comma or dot, as the API takes it (number, or null when empty). */
export const aMonto = (valor: string): number | null =>
  valor === '' ? null : Number(valor.replace(',', '.'));
