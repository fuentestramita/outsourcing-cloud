import { z } from 'zod';
import { PRIMER_ANO } from '../../shared/lib/periodo';
import { PRODUCTOS } from '../../shared/lib/productos';

/**
 * Products of the lstGeneraDVD.asp combo, in its order. "Todos Los Productos" is left out: it
 * never produced files in the ASP (user decision, 2026-12-18).
 */
export const PRODUCTOS_DVD = ['P', 'T', 'M', 'R', 'A', 'D'] as const;

export const OPCIONES_PRODUCTO_DVD = PRODUCTOS_DVD.map((value) => ({
  value,
  label: PRODUCTOS[value],
}));

/** Months as the ASP combo shows them: 01 to 12. */
export const OPCIONES_MES_DVD = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1).padStart(2, '0'),
}));

export const TODOS_LOS_ANOS = '-1';

/** As the ASP: next year down to 2008, then "Todos". */
export function opcionesAnoDvd(hoy = new Date()) {
  const desde = hoy.getFullYear() + 1;
  const anos = Array.from({ length: desde - PRIMER_ANO + 1 }, (_, i) => {
    const ano = String(desde - i);
    return { value: ano, label: ano };
  });
  return [...anos, { value: TODOS_LOS_ANOS, label: 'Todos' }];
}

const correlativo = z
  .string()
  .trim()
  .regex(/^(\d{1,5})?$/, 'Ingrese un número de hasta 5 dígitos')
  .refine((v) => v === '' || (Number(v) >= 1 && Number(v) <= 32767), 'Correlativo no válido');

export const filtrosSchema = z
  .object({
    producto: z.enum(PRODUCTOS_DVD, { error: 'Seleccione un producto' }),
    mes: z.string().regex(/^\d{1,2}$/, 'Seleccione un mes'),
    ano: z.string().regex(/^(-1|\d{4})$/, 'Seleccione un año'),
    correlativoInicio: correlativo,
    correlativoFin: correlativo,
    nroOperacion: z
      .string()
      .trim()
      .regex(/^(\d{1,15})?$/, 'Ingrese solo números (hasta 15 dígitos)'),
  })
  .superRefine((f, ctx) => {
    if (f.correlativoFin !== '' && f.correlativoInicio === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoInicio'],
        message: 'Ingrese el correlativo inicial',
      });
    }
    if (
      f.correlativoInicio !== '' &&
      f.correlativoFin !== '' &&
      Number(f.correlativoFin) < Number(f.correlativoInicio)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoFin'],
        message: 'El correlativo final no puede ser menor que el inicial',
      });
    }
  });

export type Filtros = z.infer<typeof filtrosSchema>;

/** The filters as the API takes them: empty optional fields are not sent. */
export function filtrosApi(f: Filtros): Record<string, string> {
  return Object.fromEntries(Object.entries(f).filter(([, valor]) => valor.trim() !== ''));
}
