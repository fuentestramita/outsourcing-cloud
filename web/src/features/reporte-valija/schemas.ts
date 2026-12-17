import { z } from 'zod';

/** Answer of GET /api/reporte-valija. */
export const valijaSchema = z.object({
  id: z.number(),
  fecha: z.string(),
  nroValija: z.string(),
  de: z.string(),
  ejecutivo: z.string(),
  sucursal: z.string(),
  nroOperacion: z.string(),
  ppu: z.string(),
  nroPlacas: z.string(),
  producto: z.string(),
  correlativoEntrega: z.string(),
});

export type Valija = z.infer<typeof valijaSchema>;

export const listaValijaSchema = z.object({ items: z.array(valijaSchema) });

/** Columns with the titles of lstReporteValija.asp and lstReporteValijaPrint.asp, in their order. */
export const COLUMNAS_VALIJA: readonly { clave: Exclude<keyof Valija, 'id'>; titulo: string }[] = [
  { clave: 'fecha', titulo: 'FECHA' },
  { clave: 'nroValija', titulo: 'NROVALIJA' },
  { clave: 'de', titulo: 'DE' },
  { clave: 'ejecutivo', titulo: 'EJECUTIVO' },
  { clave: 'sucursal', titulo: 'SUCURSAL' },
  { clave: 'nroOperacion', titulo: 'NRO.OPERACION/CONTRATO' },
  { clave: 'ppu', titulo: 'PPU' },
  { clave: 'nroPlacas', titulo: 'NRO.PLACAS' },
  { clave: 'producto', titulo: 'PRODUCTO' },
  { clave: 'correlativoEntrega', titulo: 'CORRELATIVO ENTREGA' },
];

export const RUTA_IMPRIMIR = '/reporte-valija/imprimir';
