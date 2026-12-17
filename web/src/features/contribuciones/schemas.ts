import { z } from 'zod';

/** Fields typed in the grid, in the column order and with the titles of contribuciones.asp. */
export const CAMPOS = [
  { clave: 'cod91APagar', titulo: 'AP Cod91' },
  { clave: 'cod304APagar', titulo: 'AP Cod304' },
  { clave: 'cod154APagar', titulo: 'AP Cod154' },
  { clave: 'cod200APagar', titulo: 'AP Cod200' },
  { clave: 'cod94APagar', titulo: 'AP Cod94' },
  { clave: 'sindatos', titulo: 'sindatos' },
  { clave: 'cod91', titulo: 'Cod91' },
  { clave: 'cod304Aseo', titulo: 'Cod304' },
  { clave: 'cod154', titulo: 'Cod154' },
  { clave: 'cod200', titulo: 'Cod200' },
  { clave: 'cod94', titulo: 'Cod94' },
  { clave: 'cod02014', titulo: 'Cod02014', anterior: true },
  { clave: 'cod02013', titulo: 'Cod02013', anterior: true },
  { clave: 'cod02012', titulo: 'Cod02012', anterior: true },
  { clave: 'cod02011', titulo: 'Cod02011', anterior: true },
  { clave: 'cod92014', titulo: 'Cod92014', anterior: true },
  { clave: 'cod92013', titulo: 'Cod92013', anterior: true },
  { clave: 'cod92012', titulo: 'Cod92012', anterior: true },
  { clave: 'cod92011', titulo: 'Cod92011', anterior: true },
  { clave: 'observaciones', titulo: 'Observaciones' },
] as const;

export type ClaveCampo = (typeof CAMPOS)[number]['clave'];

/** The ASP hides the Cod0201x and Cod9201x columns for 2016 only. */
export const ANO_SIN_CODIGOS_ANTERIORES = 2016;

export const camposVisibles = (ano: number) =>
  CAMPOS.filter((c) => !('anterior' in c) || ano !== ANO_SIN_CODIGOS_ANTERIORES);

/** Every field is varchar(50) in the database. */
export const LARGO_CAMPO = 50;

const camposSchema = z.object(
  Object.fromEntries(CAMPOS.map((c) => [c.clave, z.string()])) as Record<ClaveCampo, z.ZodString>,
);

export type CamposContribucion = z.infer<typeof camposSchema>;

/** Answer of GET /api/contribuciones. */
export const contribucionSchema = z.object({
  id: z.number(),
  revisado: z.string(),
  region: z.string(),
  comuna: z.string(),
  comunaId: z.string(),
  cuota: z.string(),
  rol: z.string(),
  subRol: z.string(),
  campos: camposSchema,
});

export type Contribucion = z.infer<typeof contribucionSchema>;

export const paginaContribucionesSchema = z.object({
  items: z.array(contribucionSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const guardadoSchema = z.object({ guardadas: z.number() });

/** Grid form: same limit as the API (api/src/modules/contribuciones/*.schemas.ts). */
const campoGrilla = z.string().max(LARGO_CAMPO, `Máximo ${String(LARGO_CAMPO)} caracteres`);

export const grillaSchema = z.object({
  filas: z.array(
    z.object(
      Object.fromEntries(CAMPOS.map((c) => [c.clave, campoGrilla])) as Record<
        ClaveCampo,
        typeof campoGrilla
      >,
    ),
  ),
});

export type GrillaForm = z.infer<typeof grillaSchema>;

export type TipoCarga = 'anual' | 'cuota';

/** Options of the ASP list, in its order. */
export const OPCIONES_TIPO: { value: TipoCarga; label: string }[] = [
  { value: 'anual', label: 'ANUAL' },
  { value: 'cuota', label: 'CUOTA' },
];

/** First year offered by contribuciones.asp. */
export const PRIMER_ANO = 2013;

/** From the current year down to 2013, as the ASP. */
export function opcionesAno(hoy = new Date()) {
  const actual = hoy.getFullYear();
  return Array.from({ length: actual - PRIMER_ANO + 1 }, (_, i) => {
    const ano = actual - i;
    return { value: ano, label: String(ano) };
  });
}

export const filtrosSchema = z.object({
  ano: z.number({ error: 'Seleccione el año' }),
  tipo: z.enum(['anual', 'cuota'], { error: 'Seleccione el tipo de carga' }),
});

export type Filtros = z.infer<typeof filtrosSchema>;

/** What the list asks the API for; it lives in the URL. */
export interface ConsultaContribuciones extends Filtros {
  page: number;
  pageSize: number;
}

/** Search of a rol in the Tesorería site, with the address and parameters of the ASP link. */
export function urlTesoreria(c: Pick<Contribucion, 'rol' | 'subRol' | 'region' | 'comunaId'>) {
  const params = new URLSearchParams({
    direccionAnterior: '',
    rolAnterior: c.rol,
    subRolAnterior: c.subRol,
    nroAnterior: '',
    complementoAnterior: '',
    regionAnterior: c.region,
    comunaAnterior: c.comunaId,
  });
  return `${URL_TESORERIA}?${params.toString()}`;
}

/** "Ingresar a TGR" button of the ASP. */
export const URL_TESORERIA =
  'https://www.tesoreria.cl/portal/portlets/acceso_usuario/bienesRaices/verBuscarPropiedad.do';
