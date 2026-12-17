import { z } from 'zod';

/** A row of the delivery: every column any of the four screens shows. */
export const itemEntregaSchema = z.object({
  id: z.number(),
  ppu: z.string(),
  nroPlacas: z.string(),
  nroOperacion: z.string(),
  nroFactura: z.string(),
  nroSolicitud: z.string(),
  fechaRecepcion: z.string(),
  tag: z.boolean(),
  solicitudBanco: z.boolean(),
  valorInscripcion: z.number(),
  valorTramita: z.number(),
  valorNotaria: z.number(),
  valorTransferencia: z.number(),
  valorCav: z.number(),
  valorAlzamiento: z.number(),
  valorDespachoCorreo: z.number(),
  valorTag: z.number(),
  observaciones: z.string(),
});

export type ItemEntrega = z.infer<typeof itemEntregaSchema>;

/** GET /api/entregas/:producto */
export const pendientesSchema = z.object({
  ano: z.number(),
  ultimoCorrelativo: z.number(),
  items: z.array(itemEntregaSchema),
});

/** POST /api/entregas/:producto */
export const entregadaSchema = z.object({ correlativo: z.number(), ano: z.number() });

export type Entregada = z.infer<typeof entregadaSchema>;

/** GET /api/entregas/:producto/:ano/:correlativo */
export const entregaSchema = z.object({
  correlativo: z.number(),
  ano: z.number(),
  fechaEntrega: z.string(),
  observaciones: z.string(),
  items: z.array(itemEntregaSchema),
});

export type Entrega = z.infer<typeof entregaSchema>;

/** ObservacionEntrega is varchar(800). */
export const MAX_OBSERVACIONES = 800;

/** Correlativo above the last one of the year, as the ASP pages check before printing. */
export const formEntregaSchema = (ultimo: number) =>
  z.object({
    correlativo: z
      .string()
      .trim()
      .min(1, 'Tiene que ingresar un valor correlativo')
      .regex(/^\d{1,9}$/, 'El correlativo tiene que ser un valor numérico')
      .refine(
        (valor) => Number(valor) > ultimo,
        `El Correlativo debe ser mayor a ${String(ultimo)}`,
      ),
    observaciones: z
      .string()
      .max(MAX_OBSERVACIONES, `Máximo ${String(MAX_OBSERVACIONES)} caracteres`),
  });

export type FormEntrega = z.infer<ReturnType<typeof formEntregaSchema>>;
