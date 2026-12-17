import { z } from 'zod';
import { fechaSchema } from '../../shared/fecha.js';

/*
 * Pieces shared by the product forms (frmReingreso.asp, frmAlzamiento.asp…): the plate, the
 * typed-as-text numbers and dates, "Año Filtro" and "Observaciones Limbo".
 */

/** ObservacionesLimbo is varchar(50): the chosen ids joined with ", ", as the ASP list posts them. */
const LARGO_OBSERVACIONES = 50;
const ANO_MINIMO = 2008;

/** PPU as typed in the ASP field (6 characters), in upper case. */
export const ppu = z
  .string({ error: 'Ingrese la patente' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,6}$/, 'Patente no válida: hasta 6 letras y números');

export const ppuDv = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9K]?$/, 'Dígito no válido')
  .default('');

export const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`)
    .default('');

/** Whole number typed as text ('' = empty), up to `digitos` digits. */
export const numero = (digitos: number) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{0,${String(digitos)}}$`), `Solo números, hasta ${String(digitos)}`)
    .default('')
    .transform((v) => (v === '' ? null : Number(v)));

export const fecha = z.union([z.literal(''), fechaSchema]).default('');

/** Amount as the lists of spListadoMonto write it ("0,4", "4330"); '' = none. Stored as float. */
export const monto = z
  .string()
  .trim()
  .regex(/^(-?\d{1,12}([.,]\d{1,6})?)?$/, 'Monto no válido')
  .default('')
  .transform((v) => (v === '' ? null : Number(v.replace(',', '.'))));

/** null = "-- Seleccione --". */
export const idOpcional = z.number().int().positive().nullable().default(null);

/** -1 = "Todos". */
export const anoFiltro = z
  .number()
  .int()
  .refine((a) => a === -1 || (a >= ANO_MINIMO && a <= new Date().getFullYear() + 1), {
    error: 'Año no válido',
  });

export const observacionesLimbo = z
  .array(z.number().int().positive())
  .max(20)
  .default([])
  .refine((ids) => new Set(ids).size === ids.length, 'Observaciones repetidas')
  .refine(
    (ids) => ids.join(', ').length <= LARGO_OBSERVACIONES,
    'Demasiadas observaciones para guardar',
  );

export const ppuSchemas = { params: z.object({ ppu }) };

/** "1, 3" (how the ASP multiple list posts it) to [1, 3]; anything else is skipped. */
export function idsObservaciones(valor: string | null): number[] {
  if (!valor) return [];
  return valor
    .split(',')
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export const textoNumero = (n: number | null) => (n === null ? '' : String(n));
export const vacioANulo = (v: string) => (v === '' ? null : v);

/** frmReingreso.asp and frmAlzamiento.asp fill "Material" with BGL for this client when empty. */
const CLIENTE_MATERIAL_BGL = 8;
export const materialDelCliente = (clienteId: number, material: string) =>
  material === '' && clienteId === CLIENTE_MATERIAL_BGL ? 'BGL' : material;

/** A stored amount as the lists write it ("0,4"); null = "". */
export const textoMonto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
