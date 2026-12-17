import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';

/*
 * Formulario Transferencia. The fields are listed once by kind (text, list, yes/no) and both the
 * API response and the form are built from those lists.
 */

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), 'Fecha no válida (dd/mm/aaaa)');

const numero = (digitos: number) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{0,${String(digitos)}}$`), 'Solo números');

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`);

/** Amount as the lists write it ("0,3"); also typed (precio, avalúo, Valor F88). */
const monto = z
  .string()
  .trim()
  .regex(/^(-?\d{1,12}([.,]\d{1,6})?)?$/, 'Monto no válido');

const ppuDv = z
  .string()
  .trim()
  .regex(/^[0-9Kk]?$/, 'Dígito no válido');

/** Text fields that the screen edits, with the validation of the API. */
const TEXTOS = {
  ppu: z.string(),
  ppuDv,
  nroOperacion: texto(15),
  nroFactura: numero(15),
  codigoCliente: texto(20),
  material: texto(10),
  fechaRecepcionBanco: fecha,
  fechaPadron: fecha,
  rutCliente: texto(13),
  origen: texto(50),
  vencimientoContrato: fecha,
  razonSocialCliente: texto(300),
  comentario: texto(1024),
  domicilioCliente: texto(255),
  numDomicilioCliente: texto(10),
  complementoCliente: texto(128),
  comunaCliente: texto(60),
  ciudadCliente: texto(60),
  claveCorreo: texto(15),
  contactoCliente: texto(128),
  correlativo: numero(9),
  telefonoContactoCliente: texto(15),
  folio: numero(18),
  emailContactoCliente: texto(128),
  nroSolicitudRnvm: numero(15),
  fechaSolicitud: fecha,
  oficina: texto(20),
  fechaIngresoRnvm: fecha,
  nroValija: numero(8),
  fechaEntregaValija: fecha,
  ejecutivo: texto(100),
  sucursal: texto(100),
  oficinaSolicitudMt: texto(20),
  nroSolicitudMt: numero(15),
  fechaSolicitudMt: fecha,
  entOficinaSolicitudMt: texto(49),
  entNroSolicitudMt: numero(18),
  entFechaSolicitudMt: fecha,
  valorTramita: monto,
  valorNotaria: monto,
  valorTransferencia: monto,
  valorCav: monto,
  valorDespachoCorreo: monto,
  valorF88: monto,
  color: texto(25),
  anoFabricacion: numero(4),
  nroMotor: texto(50),
  nroChasis: texto(50),
  nroSerieVin: texto(50),
  nroDocumento: numero(15),
  lugarDocumento: texto(25),
  fechaDocumento: fecha,
  emisorDocumento: texto(50),
  rutEmisor: texto(12),
  precioVenta: monto,
  impuestoTgr: monto,
  avaluoFiscal: monto,
  derechoMunicipal: monto,
  propietarioActual: texto(50),
  rutPropietarioActual: texto(13),
  razonSocialPropietarioActual: texto(255),
  direccionPropietarioActual: texto(255),
  nroDireccionPropietarioActual: texto(5),
  complementoPropietarioActual: texto(50),
  comunaPropietarioActual: texto(60),
  ciudadPropietarioActual: texto(60),
  rutAdquirente: texto(13),
  razonSocialAdquirente: texto(255),
  direccionAdquirente: texto(255),
  nroDireccionAdquirente: texto(5),
  complementoAdquirente: texto(50),
  comunaAdquirente: texto(60),
  ciudadAdquirente: texto(60),
  contacto: texto(128),
  telefonoContacto: texto(15),
  emailContacto: texto(128),
  codigoDespachoCorreo: texto(40),
};

/** Lists ("-- Seleccione --" = null). */
export const LISTAS_ID = [
  'estadoId',
  'tipoVehiculoId',
  'marcaId',
  'modeloId',
  'tipoDocumentoId',
  'notarioId',
  'observacionCorreoId',
] as const;

const CASILLAS = [
  'inscripcionOriginal',
  'entregaListado',
  'chkRut',
  'chkEc',
  'entregaValija',
  'alzamiento',
  'chkF88',
  'solicitudTransferencia',
  'solicitudAlzamiento',
  'facturaTransferencia',
  'certificadoAnotaciones',
  'pagoF23Tgr',
  'boletaNotaria',
  'fotocopiaRutBanco',
  'certificadoCombustibles',
  'certificadoLeasing',
  'cesionDerechos',
  'detalleValores',
  'padron',
  'compraVenta',
  'ordenJudicial',
  'avisoCav',
  'limitaciones',
  'zonaFranca',
  'meraTenencia',
  'rechazoPrimera',
  'multas',
  'solicitaDespacho',
  'imprimirParaDespacho',
  'estadoEntrega',
] as const;

/**
 * Shown only or not shown: the API keeps or computes them. "pdf" (the stored name) is not shown:
 * the form shows the PDFs that exist (GET …/archivos), as the ASP.
 */
export const SOLO_PANTALLA = ['estadoAlzamiento', 'fechaEntrega', 'pdf'] as const;

function todos<K extends string, S extends z.ZodType>(claves: readonly K[], schema: S) {
  return Object.fromEntries(claves.map((k) => [k, schema])) as Record<K, S>;
}

const claves = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];

export const transferenciaSchema = z.object({
  id: z.number().nullable(),
  aBanco: z.boolean(),
  anoFiltro: z.number(),
  observacionesLimbo: z.array(z.number()),
  ...todos(claves(TEXTOS), z.string()),
  ...todos(LISTAS_ID, z.number().nullable()),
  ...todos(CASILLAS, z.boolean()),
  ...todos(SOLO_PANTALLA, z.string()),
});

export type Transferencia = z.infer<typeof transferenciaSchema>;

export const busquedaSchema = z.object({
  transferencia: transferenciaSchema.nullable(),
  desdePrimeraInscripcion: z.boolean(),
  productos: z.array(z.string()),
});

const opciones = z.array(z.object({ id: z.number(), nombre: z.string() }));

export const catalogosSchema = z.object({
  estados: opciones,
  observacionesLimbo: z.array(z.object({ id: z.number(), texto: z.string() })),
  tiposVehiculo: opciones,
  marcas: opciones,
  observacionesCorreo: opciones,
  tiposDocumento: opciones,
  notarios: opciones,
  montos: z.object({
    tramita: z.array(z.string()),
    notaria: z.array(z.string()),
    transferencia: z.array(z.string()),
    cav: z.array(z.string()),
    despachoCorreo: z.array(z.string()),
  }),
});

export type Catalogos = z.infer<typeof catalogosSchema>;
export const modelosSchema = opciones;

export const direccionSchema = z
  .object({
    razonSocial: z.string().nullable(),
    direccion: z.string().nullable(),
    numero: z.string().nullable(),
    complemento: z.string().nullable(),
    comuna: z.string().nullable(),
    ciudad: z.string().nullable(),
  })
  .nullable();

export const formSchema = z
  .object({
    anoFiltro: z.string(),
    observacionesLimbo: z.array(z.string()).max(20),
    ...TEXTOS,
    ...todos(LISTAS_ID, z.string()),
    ...todos(CASILLAS, z.boolean()),
    ...todos(SOLO_PANTALLA, z.string()),
  })
  .superRefine((v, ctx) => {
    if (v.ppu.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['ppu'], message: 'Ingrese la patente' });
    } else if (!/^[A-Za-z0-9]{1,6}$/.test(v.ppu.trim())) {
      ctx.addIssue({
        code: 'custom',
        path: ['ppu'],
        message: 'Patente no válida: hasta 6 letras y números',
      });
    }
  });

export type TransferenciaForm = z.input<typeof formSchema>;
export type TransferenciaFormValido = z.output<typeof formSchema>;

/** What the API receives: the editable fields (it rejects unknown ones), lists as numbers. */
export type DatosTransferencia = Omit<
  TransferenciaFormValido,
  (typeof SOLO_PANTALLA)[number] | (typeof LISTAS_ID)[number] | 'anoFiltro' | 'observacionesLimbo'
> & {
  anoFiltro: number;
  observacionesLimbo: number[];
} & Record<(typeof LISTAS_ID)[number], number | null>;
