import { z } from 'zod';

/** A dispatch sheet (POST /api/despacho-correo/masivo and /reimpresion/:id). */
export const hojaSchema = z.object({
  id: z.number(),
  tipoSolicitudId: z.string(),
  banco: z.string(),
  ppu: z.string(),
  entrega: z.string(),
  tipoSolicitud: z.string(),
  codigo: z.string(),
  cliente: z.string(),
  nroOperacion: z.string(),
  direccion: z.string(),
  contacto: z.string(),
  telefono: z.string(),
  documentos: z.array(z.string()),
});

export type HojaDespacho = z.infer<typeof hojaSchema>;

export const hojasSchema = z.object({ hojas: z.array(hojaSchema) });

export const pendientesSchema = z.object({ total: z.number() });

export const reimpresionSchema = z.object({
  id: z.number(),
  producto: z.string(),
  ppu: z.string(),
});

export type DespachoReimpresion = z.infer<typeof reimpresionSchema>;

export const paginaReimpresionSchema = z.object({
  items: z.array(reimpresionSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/** Print views, outside the common layout (opened in their own window). */
export const RUTA_IMPRIMIR = '/despacho-correo/imprimir';
export const rutaReimprimir = (id: number) => `${RUTA_IMPRIMIR}/${String(id)}`;

/** Products of the re-print filter, with the ASP texts ('' = all). */
export const OPCIONES_PRODUCTO_REIMPRESION = [
  { value: '', label: 'Todos Los Productos' },
  { value: 'P', label: 'Primera Inscripción' },
  { value: 'T', label: 'Transferencia' },
  { value: 'M', label: 'Mera Tenencia' },
  { value: 'R', label: 'Reingreso' },
  { value: 'A', label: 'Alzamiento' },
  { value: 'D', label: 'Reingreso MT' },
] as const;

export type ProductoReimpresion = (typeof OPCIONES_PRODUCTO_REIMPRESION)[number]['value'];

export const PRIMER_ANO = 2008;
export const TODOS_LOS_ANOS = -1;

/** From next year down to 2008, then "Todos", as the ASP. */
export function opcionesAnoProceso(hoy = new Date()) {
  const ultimo = hoy.getFullYear() + 1;
  return [
    ...Array.from({ length: ultimo - PRIMER_ANO + 1 }, (_, i) => ({
      value: ultimo - i,
      label: String(ultimo - i),
    })),
    { value: TODOS_LOS_ANOS, label: 'Todos' },
  ];
}

export const filtrosSchema = z.object({
  producto: z.enum(['', 'P', 'T', 'M', 'R', 'A', 'D']),
  ano: z.number({ error: 'Seleccione el año' }),
  ppu: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{0,6}$/, 'PPU no válida (hasta 6 letras y números)'),
});

export type Filtros = z.infer<typeof filtrosSchema>;

export interface ConsultaReimpresion extends Filtros {
  page: number;
  pageSize: number;
}
