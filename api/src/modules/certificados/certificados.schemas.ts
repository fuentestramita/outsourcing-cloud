import { z } from 'zod';
import type { Permission } from '../permissions/permissions.js';
import { filtrosSchema } from '../productos/productos.schemas.js';

export const TIPOS_CERTIFICADO = ['leasing', 'copec', 'tag'] as const;
export type TipoCertificado = (typeof TIPOS_CERTIFICADO)[number];

/**
 * Forms that print certificates, with the permission they need and the certificates they offer
 * (frmPrimeraInscripcion.asp: Cert.L., Cert.Copec, Aut.TAG; frmTransferencia.asp: Cert.L., Cert.Copec).
 */
export const PRODUCTOS_CERTIFICADO = {
  primeraInscripcion: {
    permiso: 'primeraInscripcion.ver',
    tipos: ['leasing', 'copec', 'tag'],
  },
  transferencia: { permiso: 'transferencia.ver', tipos: ['leasing', 'copec'] },
} as const satisfies Record<string, { permiso: Permission; tipos: readonly TipoCertificado[] }>;

export type ProductoCertificado = keyof typeof PRODUCTOS_CERTIFICADO;

const PRODUCTOS = Object.keys(PRODUCTOS_CERTIFICADO) as [
  ProductoCertificado,
  ...ProductoCertificado[],
];

export const emitirSchemas = {
  params: z
    .object({
      producto: z.enum(PRODUCTOS, { error: 'Formulario no válido' }),
      tipo: z.enum(TIPOS_CERTIFICADO, { error: 'Certificado no válido' }),
    })
    .strict(),
  body: z
    .object({ maestroId: z.number({ error: 'Registro no válido' }).int().positive() })
    .strict(),
};

/** Name of an image of the private folder: letters, digits, "_" and "-", .jpg/.jpeg/.png. */
export const NOMBRE_IMAGEN = /^[\w-]+\.(jpe?g|png)$/i;

export const imagenSchemas = {
  params: z.object({ nombre: z.string().regex(NOMBRE_IMAGEN, 'Imagen no válida') }).strict(),
};

// --- Private templates (plantillas.json in CERTIFICADOS_DIR, outside the repository) ---

const imagen = z.string().regex(NOMBRE_IMAGEN);

/**
 * A signature: the image alone, or (with lineas) a box with the image as background and the name
 * and position written over it, as the Santander certificates in the ASP.
 */
const firmaSchema = z
  .object({
    imagen,
    lineas: z
      .array(z.object({ texto: z.string(), negrita: z.boolean().optional() }).strict())
      .optional(),
    /** Space above the signature, in px (the second Santander signature goes 52 px lower). */
    margenSuperior: z.number().int().min(0).max(400).optional(),
  })
  .strict();

const encabezadoSchema = z.union([
  z.object({ texto: z.string().min(1) }).strict(),
  z.object({ imagen, ancho: z.number().int().positive().max(794).optional() }).strict(),
]);

const firmasSchema = z
  .object({
    leasing: z.array(firmaSchema).optional(),
    copec: z.array(firmaSchema).optional(),
    tag: z.array(firmaSchema).optional(),
  })
  .strict();

const clienteSchema = z
  .object({
    encabezado: encabezadoSchema.optional(),
    firmas: firmasSchema.optional(),
    /** Body of the TAG certificate for this client (if missing, the general one). */
    parrafosTag: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const plantillasSchema = z
  .object({
    /** Body of the TAG certificate. Placeholders: see CAMPOS_PARRAFO. */
    parrafosTag: z.array(z.string().min(1)),
    clientes: z.record(z.string().regex(/^\d+$/), clienteSchema),
  })
  .strict();

export type Plantillas = z.output<typeof plantillasSchema>;
export type PlantillaCliente = z.output<typeof clienteSchema>;
export type Firma = z.output<typeof firmaSchema>;
export type Encabezado = z.output<typeof encabezadoSchema>;

/** Placeholders of the TAG paragraphs, written as {nombre}. */
export const CAMPOS_PARRAFO = [
  'tipoVehiculo',
  'marca',
  'modelo',
  'ano',
  'ppu',
  'razonSocialCliente',
  'rutCliente',
  'domicilioCliente',
  'comunaCliente',
] as const;
export type CampoParrafo = (typeof CAMPOS_PARRAFO)[number];

/** What the print page receives: the texts are final, the web only lays them out. */
export interface Certificado {
  tipo: TipoCertificado;
  /** "18 de diciembre de 2026", with the date of Chile. */
  fecha: string;
  /** The bank that certifies (the active client). */
  emisor: { nombre: string; rut: string };
  encabezado: Encabezado | null;
  nroFactura: string;
  nroOperacion: string;
  razonSocialCliente: string;
  rutCliente: string;
  /** "01 de abril de 2028", or "**** SIN FECHA *****" as the ASP. */
  vencimiento: string;
  vehiculo: { tipo: string; marca: string; modelo: string; color: string; ppu: string };
  /** TAG only, with the placeholders filled. */
  parrafos: string[];
  firmas: Firma[];
}

/** Certificados Masivos: the same filters as the Productos list. */
export const masivosSchemas = { query: filtrosSchema };
