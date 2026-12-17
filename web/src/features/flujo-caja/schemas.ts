import { z } from 'zod';

const numero = z.number();
const cliente = z.object({ id: z.number(), nombre: z.string() });
export type ClienteFlujo = z.infer<typeof cliente>;

const resumenSchema = z.object({
  filas: z.array(
    z.object({ producto: z.string(), celdas: z.array(numero.nullable()), total: numero }),
  ),
  totales: z.array(numero.nullable()),
  totalesMes: z.array(numero),
  total: numero,
});
export type Resumen = z.infer<typeof resumenSchema>;

const claveProducto = z.enum([
  'servicioTramita',
  'notaria',
  'rnvm',
  'cav',
  'despachoCorreo',
  'tag',
  'impuestoTgr',
  'consultaPdf',
]);

const tablaProductoSchema = z.object({
  titulo: z.string(),
  columnas: z.array(z.object({ clave: claveProducto, titulo: z.string(), decimales: numero })),
  filas: z.array(
    z.object({
      numero,
      cliente: z.string(),
      mes: numero,
      valores: z.partialRecord(claveProducto, numero),
    }),
  ),
  totales: z.partialRecord(claveProducto, numero),
  total: numero,
});
export type TablaProducto = z.infer<typeof tablaProductoSchema>;
export type FilaProducto = TablaProducto['filas'][number];

/** Answer of GET /api/flujo-caja/reporte. */
export const reporteSchema = z.object({
  meses: z.array(numero),
  clientes: z.array(cliente),
  servicio: resumenSchema,
  reembolso: resumenSchema,
  productos: z.array(tablaProductoSchema),
});
export type ReporteFlujoCaja = z.infer<typeof reporteSchema>;

export const clientesSchema = z.object({ items: z.array(cliente) });

export const costosSchema = z.object({
  costos: z.array(z.object({ id: numero, nombre: z.string(), montos: z.array(numero) })),
});
export type CostoAdicional = z.infer<typeof costosSchema>['costos'][number];

export const grabadosSchema = z.object({ grabados: numero });

/** What the URL keeps: the report runs only when it has the UF. */
export interface ConsultaFlujoCaja {
  ano: number;
  cliente?: number;
  mes?: number;
  uf?: number;
}

/** UF as typed: "37512", "37.512" or "37.512,45" (up to 3 decimals). */
const UF = /^(\d{1,3}(\.\d{3})+|\d{1,7})(,\d{1,3})?$/;
export const aUf = (valor: string): number => Number(valor.replaceAll('.', '').replace(',', '.'));
export const deUf = (valor: number): string => String(valor).replace('.', ',');

const MENSAJE_UF = 'Debe ingresar Valor UF al último día del mes';

/** Filter form; the UF is required to see the results (as the ASP asks before searching). */
export function filtrosSchema(ufObligatoria: boolean) {
  return z
    .object({
      cliente: z.string(),
      mes: z.string(),
      ano: z.string().min(1, 'Seleccione el año'),
      uf: z.string().trim(),
    })
    .superRefine((f, ctx) => {
      if (f.uf === '') {
        if (ufObligatoria) ctx.addIssue({ code: 'custom', path: ['uf'], message: MENSAJE_UF });
      } else if (!UF.test(f.uf) || aUf(f.uf) <= 0) {
        ctx.addIssue({ code: 'custom', path: ['uf'], message: 'Ej.: 37.512,45' });
      }
    });
}
export type Filtros = z.infer<ReturnType<typeof filtrosSchema>>;

/** Grid of monthly additional costs: twelve masked amounts per cost. */
export const costosFormSchema = z.object({
  costos: z.array(z.object({ id: numero, nombre: z.string(), montos: z.array(z.string()) })),
});
export type CostosForm = z.infer<typeof costosFormSchema>;
