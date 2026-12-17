import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';
import {
  anoFiltro,
  fecha,
  idOpcional,
  monto,
  numero,
  ppu,
  ppuDv,
  texto,
} from '../formulario-producto/comun.schemas.js';

/** A valid RUT is formatted; another one is kept as typed (the ASP only warned with ValidaRut). */
const rut = (max: number) => texto(max).transform((v) => (esRutValido(v) ? formatearRut(v) : v));

const si = z.boolean().default(false);

/** Fields of one of the despacho blocks the screen edits (MaestroDocumentos). */
const despachoSchema = z.strictObject({
  origen: texto(50),
  placas: si,
  tag: si,
  padron: si,
  certificados: si,
  soap: si,
  solicitaDespacho: si,
  imprimirEntrega: si,
  estadoEntrega: si,
  observaciones: texto(500),
});

export type DatosDespacho = z.output<typeof despachoSchema>;

/** Blocks DESPACHO 1 PLACAS, 2 PADRÓN, CERTIFICADO L/C and 3 TAG. */
export const BLOQUES_DESPACHO = 3;

/*
 * Lengths: the smaller one of the ASP field, the parameter of spInsertPrimeraInscripcion and the
 * column of Maestro (a longer value would make the procedure fail).
 */
export const datosSchema = z.strictObject({
  // Tramita
  anoFiltro,
  ppu,
  ppuDv,
  nroOperacion: texto(15),
  origen: texto(10),
  estadoId: idOpcional,
  nroFactura: numero(18),
  rutCliente: rut(13),
  vencimientoContrato: fecha,
  razonSocialCliente: texto(300),
  rutRepresentanteLegal: rut(15),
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
  entregaListado: si,
  oficina: texto(50),
  fechaSolicitudRnvm: fecha,
  chkRut: si,
  chkEc: si,
  chkCi: si,
  nroValija: numero(8),
  entregaValija: si,
  ejecutivo: texto(100),
  sucursal: texto(100),
  fechaRecepcionBanco: fecha,
  fechaPadron: fecha,
  claveCorreo: texto(50).pipe(z.string().regex(/^\d*$/, 'Solo números')),
  observacionEntregaId: idOpcional,
  nroPlacas: z.enum(['', '1', '2']).default(''),
  tieneTag: si,
  chkPlacas: si,
  fechaIngresoRnvm: fecha,
  comentario: texto(1024),
  correlativo: numero(9),
  folio: numero(18),
  valorInscripcion: monto,
  valorTramita: monto,
  valorServicioTag: monto,
  valorNotaria: monto,
  valorDespachoCorreo: monto,
  chkF88: si,
  valorF88: monto,
  fotocopiaLegalizadaCert5594: si,
  fotocopiaRutBanco: si,
  chk1U: si,
  chk2U: si,
  chk3U: si,
  chk4U: si,
  solicitudPrimera: si,
  certificadoLeasing: si,
  certificadoCombustibles: si,
  contratoTelevia: si,
  convenioPac: si,
  dispositivoTelevia: si,
  contratoLeasing: si,
  padron: si,
  pendienteContrato: si,
  pendienteAnotacionMeratenencia: si,
  despachoExterno: si,
  informativoSeguro: si,
  // Datos Vehículo
  tipoVehiculoId: idOpcional,
  marcaId: idOpcional,
  modeloId: idOpcional,
  anoFabricacion: numero(4),
  color: texto(50),
  nroPuertas: numero(4),
  nroAsientos: numero(4),
  carga: numero(18),
  unidadCargaId: idOpcional,
  nroMotor: texto(50),
  nroChasis: texto(50),
  nroSerie: texto(50),
  nroVin: texto(50),
  combustibleId: idOpcional,
  pesoBruto: numero(18),
  unidadPesoId: idOpcional,
  traccion: texto(4),
  potenciaMotor: texto(50),
  unidadPotenciaId: idOpcional,
  carroceriaId: idOpcional,
  otraCarroceria: texto(128),
  nroEjes: texto(20),
  codigoCit: texto(50),
  // Datos del Adquirente o Nuevo Propietario
  rut: rut(13),
  razonSocial: texto(500),
  domicilio: texto(255),
  numDomicilio: texto(10),
  complemento: texto(128),
  comuna: texto(60),
  ciudad: texto(60),
  // Descripción de los documentos recibidos
  tipoDocumentoId: idOpcional,
  naturalezaAdquisicion: texto(255),
  causa: numero(18),
  rutEmisor: rut(13),
  razonSocialProveedor: texto(300),
  netoFactura: monto,
  ivaFactura: monto,
  precioVenta: monto,
  lugarDocumento: texto(60),
  fechaDocumento: fecha,
  autorizante: texto(255),
  acreedor: texto(5),
  // Despacho Placa
  imprimirParaDespacho: si,
  solicitaDespacho: si,
  estadoEntrega: si,
  observacionCorreoId: idOpcional,
  fechaRecepcionPadron: fecha,
  fechaEntrega: fecha,
  // Despacho Padron
  imprimirParaDespachoPadron: si,
  solicitaDespachoPadron: si,
  estadoEntregaPadron: si,
  observacionCorreoPadronId: idOpcional,
  fechaRecepcionPadronP: fecha,
  // DESPACHO 1, 2 y 3
  despachos: z.array(despachoSchema).length(BLOQUES_DESPACHO, 'Faltan los despachos'),
});

export type DatosPrimeraInscripcion = z.output<typeof datosSchema>;

const id = z.coerce.number().int().positive();

export const idSchemas = { params: z.object({ id }) };
export const crearSchemas = { body: datosSchema };
export const modificarSchemas = { params: z.object({ id }), body: datosSchema };

/** Filtro of the ASP: PPU, N° Factura and RUT Factura; at least one. */
export const busquedaSchemas = {
  query: z
    .object({
      ppu: ppu.optional(),
      factura: z
        .string()
        .trim()
        .regex(/^\d{1,18}$/, 'N° Factura no válido')
        .transform(Number)
        .optional(),
      rutFactura: z.string().trim().min(1).max(13).optional(),
    })
    .refine((q) => Boolean(q.ppu ?? q.factura ?? q.rutFactura), {
      error: 'Ingrese la PPU, el N° Factura o el RUT Factura',
    }),
};

export const marcaSchemas = { params: z.object({ marcaId: id }) };
export const citSchemas = { params: z.object({ codigo: z.string().trim().min(1).max(50) }) };
export const rutSchemas = { params: z.object({ rut: z.string().trim().min(1).max(15) }) };
