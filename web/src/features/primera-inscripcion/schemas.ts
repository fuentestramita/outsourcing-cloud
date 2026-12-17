import { z } from 'zod';
import { esFechaValida } from '../../shared/lib/fecha';

/*
 * Formulario Primera Inscripción. The fields are listed once by kind (text, list, yes/no) and
 * both the API response and the form are built from those lists.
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

/** Amount as the lists write it ("0,3"); also typed (Valor F88, factura). */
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
  origen: texto(10),
  nroFactura: numero(18),
  rutCliente: texto(13),
  vencimientoContrato: fecha,
  razonSocialCliente: texto(300),
  rutRepresentanteLegal: texto(15),
  nombreRepresentanteLegal: texto(255),
  domicilioCliente: texto(255),
  numDomicilioCliente: texto(10),
  complementoCliente: texto(128),
  comunaCliente: texto(60),
  ciudadCliente: texto(60),
  contacto: texto(128),
  telefonoContacto: texto(15),
  emailContacto: texto(128),
  nroSolicitud: numero(18),
  oficina: texto(50),
  fechaSolicitudRnvm: fecha,
  nroValija: numero(8),
  ejecutivo: texto(100),
  sucursal: texto(100),
  fechaRecepcionBanco: fecha,
  fechaPadron: fecha,
  claveCorreo: texto(50).regex(/^\d*$/, 'Solo números'),
  nroPlacas: z.enum(['', '1', '2']),
  fechaIngresoRnvm: fecha,
  comentario: texto(1024),
  correlativo: numero(9),
  folio: numero(18),
  valorInscripcion: monto,
  valorTramita: monto,
  valorServicioTag: monto,
  valorNotaria: monto,
  valorDespachoCorreo: monto,
  valorF88: monto,
  anoFabricacion: numero(4),
  color: texto(50),
  nroPuertas: numero(4),
  nroAsientos: numero(4),
  carga: numero(18),
  nroMotor: texto(50),
  nroChasis: texto(50),
  nroSerie: texto(50),
  nroVin: texto(50),
  pesoBruto: numero(18),
  traccion: texto(4),
  potenciaMotor: texto(50),
  otraCarroceria: texto(128),
  nroEjes: texto(20),
  codigoCit: texto(50),
  rut: texto(13),
  razonSocial: texto(500),
  domicilio: texto(255),
  numDomicilio: texto(10),
  complemento: texto(128),
  comuna: texto(60),
  ciudad: texto(60),
  naturalezaAdquisicion: texto(255),
  causa: numero(18),
  rutEmisor: texto(13),
  razonSocialProveedor: texto(300),
  netoFactura: monto,
  ivaFactura: monto,
  precioVenta: monto,
  lugarDocumento: texto(60),
  fechaDocumento: fecha,
  autorizante: texto(255),
  acreedor: texto(5),
  fechaRecepcionPadron: fecha,
  fechaEntrega: fecha,
  fechaRecepcionPadronP: fecha,
};

/** Lists ("-- Seleccione --" = null). */
export const LISTAS_ID = [
  'estadoId',
  'observacionEntregaId',
  'tipoVehiculoId',
  'marcaId',
  'modeloId',
  'unidadCargaId',
  'combustibleId',
  'unidadPesoId',
  'unidadPotenciaId',
  'carroceriaId',
  'tipoDocumentoId',
  'observacionCorreoId',
  'observacionCorreoPadronId',
] as const;

const CASILLAS = [
  'entregaListado',
  'chkRut',
  'chkEc',
  'chkCi',
  'entregaValija',
  'tieneTag',
  'chkPlacas',
  'chkF88',
  'fotocopiaLegalizadaCert5594',
  'fotocopiaRutBanco',
  'chk1U',
  'chk2U',
  'chk3U',
  'chk4U',
  'solicitudPrimera',
  'certificadoLeasing',
  'certificadoCombustibles',
  'contratoTelevia',
  'convenioPac',
  'dispositivoTelevia',
  'contratoLeasing',
  'padron',
  'pendienteContrato',
  'pendienteAnotacionMeratenencia',
  'despachoExterno',
  'informativoSeguro',
  'imprimirParaDespacho',
  'solicitaDespacho',
  'estadoEntrega',
  'imprimirParaDespachoPadron',
  'solicitaDespachoPadron',
  'estadoEntregaPadron',
] as const;

/** Shown only: the API keeps or computes them. */
export const SOLO_PANTALLA = [
  'nroOperacionMt',
  'estadoMeraTenencia',
  'fechaIngresoTag',
  'codigoCliente',
  'codigoDespachoCorreo',
  'codigoDespachoPadron',
  'fechaEntregaPadron',
  'fechaDigitado',
  'pdf',
] as const;

const DESPACHO_CASILLAS = [
  'placas',
  'tag',
  'padron',
  'certificados',
  'soap',
  'solicitaDespacho',
  'imprimirEntrega',
  'estadoEntrega',
] as const;

/** Shown only in each despacho block. */
export const DESPACHO_SOLO_PANTALLA = [
  'pdfEntrega',
  'fechaRecepcion',
  'fechaEntrega',
  'codigoDespacho',
  'fechaRecepcionChxp',
  'fechaEntregaChxp',
  'codigoDespachoChxp',
  'pdfEntregaChxp',
] as const;

function todos<K extends string, S extends z.ZodType>(claves: readonly K[], schema: S) {
  return Object.fromEntries(claves.map((k) => [k, schema])) as Record<K, S>;
}

const claves = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];

const despachoSchema = z.object({
  origen: z.string(),
  observaciones: z.string(),
  ...todos(DESPACHO_CASILLAS, z.boolean()),
  ...todos(DESPACHO_SOLO_PANTALLA, z.string()),
});

export const primeraInscripcionSchema = z.object({
  id: z.number().nullable(),
  anoFiltro: z.number(),
  ...todos(claves(TEXTOS), z.string()),
  ...todos(LISTAS_ID, z.number().nullable()),
  ...todos(CASILLAS, z.boolean()),
  ...todos(SOLO_PANTALLA, z.string()),
  despachos: z.array(despachoSchema),
});

export type PrimeraInscripcion = z.infer<typeof primeraInscripcionSchema>;
export type Despacho = z.infer<typeof despachoSchema>;

export const fichaSchema = z.object({
  primeraInscripcion: primeraInscripcionSchema,
  avisos: z.object({ duplicados: z.array(z.string()), f88: z.boolean() }),
});

export type Ficha = z.infer<typeof fichaSchema>;

export const busquedaSchema = z.object({
  ficha: fichaSchema.nullable(),
  varias: z.boolean(),
  productos: z.array(z.string()),
});

const opciones = z.array(z.object({ id: z.number(), nombre: z.string() }));

export const catalogosSchema = z.object({
  estados: opciones,
  observacionesEntrega: opciones,
  tiposVehiculo: opciones,
  unidadesCarga: opciones,
  combustibles: opciones,
  unidadesPotencia: opciones,
  carrocerias: opciones,
  tiposDocumento: opciones,
  marcas: opciones,
  observacionesCorreo: opciones,
  montos: z.object({
    inscripcion: z.array(z.string()),
    tramita: z.array(z.string()),
    servicioTag: z.array(z.string()),
    notaria: z.array(z.string()),
    despachoCorreo: z.array(z.string()),
  }),
});

export type Catalogos = z.infer<typeof catalogosSchema>;
export const modelosSchema = opciones;

export const citSchema = z.object({
  marcaId: z.number().nullable(),
  modeloId: z.number().nullable(),
  tipoVehiculoId: z.number().nullable(),
  carga: z.string().nullable(),
  asientos: z.string().nullable(),
});

export const clienteRutSchema = z.object({
  razonSocialCliente: z.string().nullable(),
  domicilioCliente: z.string().nullable(),
  numDomicilioCliente: z.string().nullable(),
  complementoCliente: z.string().nullable(),
  comunaCliente: z.string().nullable(),
  ciudadCliente: z.string().nullable(),
  persona: z
    .object({
      chkRut: z.boolean(),
      chkCi: z.boolean(),
      chkEc: z.boolean(),
      rutRepresentanteLegal: z.string().nullable(),
      nombreRepresentanteLegal: z.string().nullable(),
    })
    .nullable(),
});

const despachoFormSchema = z.object({
  origen: texto(50),
  observaciones: texto(500),
  ...todos(DESPACHO_CASILLAS, z.boolean()),
  ...todos(DESPACHO_SOLO_PANTALLA, z.string()),
});

export const formSchema = z
  .object({
    anoFiltro: z.string(),
    ...TEXTOS,
    ...todos(LISTAS_ID, z.string()),
    ...todos(CASILLAS, z.boolean()),
    ...todos(SOLO_PANTALLA, z.string()),
    despachos: z.array(despachoFormSchema),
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

export type PrimeraInscripcionForm = z.input<typeof formSchema>;
export type PrimeraInscripcionFormValido = z.output<typeof formSchema>;

type DespachoForm = PrimeraInscripcionFormValido['despachos'][number];

/** What the API receives: the editable fields (it rejects unknown ones), lists as numbers. */
export type DatosPrimeraInscripcion = Omit<
  PrimeraInscripcionFormValido,
  (typeof SOLO_PANTALLA)[number] | (typeof LISTAS_ID)[number] | 'anoFiltro' | 'despachos'
> & {
  anoFiltro: number;
  despachos: Omit<DespachoForm, (typeof DESPACHO_SOLO_PANTALLA)[number]>[];
} & Record<(typeof LISTAS_ID)[number], number | null>;
