import { z } from 'zod';

/** First year offered by the ASP filter. */
export const PRIMER_ANO = 2008;
/** spListaClientesFlujo and the other report procedures take ClienteID as smallint. */
const MAX_CLIENTE = 32_767;
/** ValorUF.Valor is decimal(10,3). */
const MAX_UF = 9_999_999.999;
/** CostosMensuales.Monto is decimal(9,0). */
const MAX_COSTO = 999_999_999;
export const MESES_DEL_ANO = 12;

const ano = z.coerce
  .number({ error: 'Año no válido' })
  .int('Año no válido')
  .min(PRIMER_ANO, 'Año no válido')
  .refine((valor) => valor <= new Date().getFullYear() + 1, 'Año no válido');

const anoPorDefecto = ano.default(() => new Date().getFullYear());

const mes = z.coerce
  .number({ error: 'Mes no válido' })
  .int('Mes no válido')
  .min(1, 'Mes no válido')
  .max(MESES_DEL_ANO, 'Mes no válido');

const tresDecimales = (valor: number) => Math.abs(valor * 1000 - Math.round(valor * 1000)) < 1e-6;

const uf = z.coerce
  .number({ error: 'Ingrese el valor UF' })
  .positive('El valor UF debe ser mayor que 0')
  .max(MAX_UF, 'Valor UF demasiado grande')
  .refine(tresDecimales, 'Máximo 3 decimales');

/** Report filters: no client or month means all of them, as "Todos" in the ASP. */
const filtrosReporte = z
  .object({
    cliente: z.coerce
      .number({ error: 'Cliente no válido' })
      .int('Cliente no válido')
      .min(1, 'Cliente no válido')
      .max(MAX_CLIENTE, 'Cliente no válido')
      .optional(),
    mes: mes.optional(),
    ano: anoPorDefecto,
    /** "UF Periodo" typed in the filter: used for the months without a stored UF. */
    uf,
  })
  .strict();

export const reporteSchemas = { query: filtrosReporte };
export type FiltrosReporte = z.infer<typeof filtrosReporte>;

export const costosSchemas = { query: z.object({ ano: anoPorDefecto }).strict() };

const monto = z
  .number({ error: 'Ingrese un monto' })
  .int('El monto no lleva decimales')
  .min(0, 'El monto no puede ser negativo')
  .max(MAX_COSTO, 'Monto demasiado grande');

export const grabarCostosSchemas = {
  body: z
    .object({
      ano,
      costos: z
        .array(
          z
            .object({
              id: z.number().int().positive(),
              montos: z.array(monto).length(MESES_DEL_ANO, 'Debe indicar los 12 meses'),
            })
            .strict(),
        )
        .max(200, 'Demasiados costos')
        .refine(
          (costos) => new Set(costos.map((c) => c.id)).size === costos.length,
          'Hay costos repetidos',
        ),
    })
    .strict(),
};
export type CostosAGrabar = z.infer<typeof grabarCostosSchemas.body>;

/** As the ASP, the UF of "Todos los meses" is stored under month -1. */
export const MES_TODOS = -1;

export const ufSchemas = {
  body: z
    .object({
      mes: z.union([z.literal(MES_TODOS), mes]),
      ano,
      valor: uf,
    })
    .strict(),
};
export type UfAGrabar = z.infer<typeof ufSchemas.body>;
