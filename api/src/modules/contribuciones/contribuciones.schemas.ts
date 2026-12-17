import { z } from 'zod';

/** First year offered by contribuciones.asp. */
export const PRIMER_ANO = 2013;

/**
 * Fields typed in the grid: the key used by the API and the web, and the column of
 * spListaContribuciones_v2, which is also the parameter name of spActualizaContribucion.
 */
export const CAMPOS = [
  { clave: 'cod91APagar', columna: 'Cod91APagar' },
  { clave: 'cod304APagar', columna: 'Cod304APAgar' },
  { clave: 'cod154APagar', columna: 'Cod154APagar' },
  { clave: 'cod200APagar', columna: 'Cod200APagar' },
  { clave: 'cod94APagar', columna: 'Cod94APagar' },
  { clave: 'sindatos', columna: 'sindatos' },
  { clave: 'cod91', columna: 'cod91' },
  { clave: 'cod304Aseo', columna: 'cod304Aseo' },
  { clave: 'cod154', columna: 'Cod154' },
  { clave: 'cod200', columna: 'Cod200' },
  { clave: 'cod94', columna: 'Cod94' },
  { clave: 'cod02014', columna: 'Cod02014' },
  { clave: 'cod02013', columna: 'Cod02013' },
  { clave: 'cod02012', columna: 'Cod02012' },
  { clave: 'cod02011', columna: 'Cod02011' },
  { clave: 'cod92014', columna: 'Cod92014' },
  { clave: 'cod92013', columna: 'Cod92013' },
  { clave: 'cod92012', columna: 'Cod92012' },
  { clave: 'cod92011', columna: 'Cod92011' },
  { clave: 'observaciones', columna: 'Observaciones' },
] as const;

export type ClaveCampo = (typeof CAMPOS)[number]['clave'];
export type ColumnaCampo = (typeof CAMPOS)[number]['columna'];

/** Every field is varchar(50) in Contribuciones and in spActualizaContribucion. */
const LARGO_CAMPO = 50;
/** Rows saved in one request: at most one page of the grid. */
export const MAX_FILAS_GUARDAR = 100;

/** ASP values of TipoCarga: 'A' (ANUAL) or empty (CUOTA). */
export const TIPOS_CARGA = { anual: 'A', cuota: '' } as const;
export type TipoCarga = keyof typeof TIPOS_CARGA;

export const listaSchemas = {
  query: z.object({
    ano: z.coerce
      .number({ error: 'Año no válido' })
      .int('Año no válido')
      .min(PRIMER_ANO, 'Año no válido')
      .refine((valor) => valor <= new Date().getFullYear(), 'Año no válido')
      .default(() => new Date().getFullYear()),
    // As the ASP: CUOTA is selected when nothing was chosen.
    tipo: z.enum(['anual', 'cuota']).default('cuota'),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    pageSize: z.coerce.number().int().min(10).max(MAX_FILAS_GUARDAR).default(50),
  }),
};

export type ListaContribucionesQuery = z.output<typeof listaSchemas.query>;

const campo = z
  .string()
  .trim()
  .max(LARGO_CAMPO, `Máximo ${String(LARGO_CAMPO)} caracteres`);

const campos = Object.fromEntries(CAMPOS.map((c) => [c.clave, campo])) as Record<
  ClaveCampo,
  typeof campo
>;

export const filaGuardarSchema = z
  .object({ id: z.number().int().positive().max(999_999_999_999), ...campos })
  .strict();

export type FilaGuardar = z.infer<typeof filaGuardarSchema>;

export const guardarSchemas = {
  body: z
    .object({
      filas: z
        .array(filaGuardarSchema)
        .min(1, 'No hay cambios para grabar')
        .max(MAX_FILAS_GUARDAR, `Máximo ${String(MAX_FILAS_GUARDAR)} filas por vez`),
    })
    .strict(),
};
