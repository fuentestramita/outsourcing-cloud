import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';
import {
  anoFiltro,
  fecha,
  idOpcional,
  monto,
  numero,
  observacionesLimbo,
  ppu,
  ppuDv,
  ppuSchemas,
  texto,
} from '../formulario-producto/comun.schemas.js';

/** A valid RUT is formatted; another one is kept as typed (the ASP did not check it). */
const rut = (max: number) => texto(max).transform((v) => (esRutValido(v) ? formatearRut(v) : v));

const si = z.boolean().default(false);

/*
 * Lengths: the smaller one of the ASP field, the parameter of spInsertTransferenciaBanco and the
 * column of Maestro (a longer value would make the procedure fail).
 */
export const datosSchema = z.strictObject({
  // Filtro / Proceso Tramita
  anoFiltro,
  ppu,
  ppuDv,
  nroOperacion: texto(15),
  nroFactura: numero(15),
  codigoCliente: texto(20),
  material: texto(10),
  fechaRecepcionBanco: fecha,
  fechaPadron: fecha,
  rutCliente: rut(13),
  origen: texto(50),
  vencimientoContrato: fecha,
  inscripcionOriginal: si,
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
  observacionesLimbo,
  estadoId: idOpcional,
  nroSolicitudRnvm: numero(15),
  entregaListado: si,
  fechaSolicitud: fecha,
  chkRut: si,
  chkEc: si,
  oficina: texto(20),
  fechaIngresoRnvm: fecha,
  nroValija: numero(8),
  entregaValija: si,
  fechaEntregaValija: fecha,
  ejecutivo: texto(100),
  sucursal: texto(100),
  // ALZAMIENTO DE ANOTACION / ENTREGA DE ALZAMIENTO
  oficinaSolicitudMt: texto(20),
  nroSolicitudMt: numero(15),
  fechaSolicitudMt: fecha,
  entOficinaSolicitudMt: texto(49),
  entNroSolicitudMt: numero(18),
  entFechaSolicitudMt: fecha,
  // Valores
  valorTramita: monto,
  valorNotaria: monto,
  valorTransferencia: monto,
  valorCav: monto,
  valorDespachoCorreo: monto,
  alzamiento: si,
  chkF88: si,
  valorF88: monto,
  // Documentos
  solicitudTransferencia: si,
  solicitudAlzamiento: si,
  facturaTransferencia: si,
  certificadoAnotaciones: si,
  pagoF23Tgr: si,
  boletaNotaria: si,
  fotocopiaRutBanco: si,
  certificadoCombustibles: si,
  certificadoLeasing: si,
  cesionDerechos: si,
  detalleValores: si,
  padron: si,
  compraVenta: si,
  ordenJudicial: si,
  // DATOS VEHÍCULO
  tipoVehiculoId: idOpcional,
  marcaId: idOpcional,
  modeloId: idOpcional,
  color: texto(25),
  anoFabricacion: numero(4),
  nroMotor: texto(50),
  nroChasis: texto(50),
  nroSerieVin: texto(50),
  // DESCRIPCIÓN DE LOS DOCUMENTOS RECIBIDOS
  tipoDocumentoId: idOpcional,
  nroDocumento: numero(15),
  lugarDocumento: texto(25),
  fechaDocumento: fecha,
  emisorDocumento: texto(50),
  rutEmisor: rut(12),
  // PRE-TRANSFERENCIA
  precioVenta: monto,
  impuestoTgr: monto,
  avaluoFiscal: monto,
  avisoCav: si,
  derechoMunicipal: monto,
  notarioId: idOpcional,
  limitaciones: si,
  zonaFranca: si,
  meraTenencia: si,
  rechazoPrimera: si,
  multas: si,
  propietarioActual: texto(50),
  // DATOS PROPIETARIO ACTUAL
  rutPropietarioActual: rut(13),
  razonSocialPropietarioActual: texto(255),
  direccionPropietarioActual: texto(255),
  nroDireccionPropietarioActual: texto(5),
  complementoPropietarioActual: texto(50),
  comunaPropietarioActual: texto(60),
  ciudadPropietarioActual: texto(60),
  // DATOS ADQUIRENTE / NUEVO PROPIETARIO
  rutAdquirente: rut(13),
  razonSocialAdquirente: texto(255),
  direccionAdquirente: texto(255),
  nroDireccionAdquirente: texto(5),
  complementoAdquirente: texto(50),
  comunaAdquirente: texto(60),
  ciudadAdquirente: texto(60),
  contacto: texto(128),
  telefonoContacto: texto(15),
  emailContacto: texto(128),
  // Despacho Correo
  solicitaDespacho: si,
  imprimirParaDespacho: si,
  codigoDespachoCorreo: texto(40),
  estadoEntrega: si,
  observacionCorreoId: idOpcional,
});

export type DatosTransferencia = z.output<typeof datosSchema>;

export { ppuSchemas };
export const crearSchemas = { body: datosSchema };
export const modificarSchemas = { params: ppuSchemas.params, body: datosSchema };

const id = z.coerce.number().int().positive();
export const marcaSchemas = { params: z.object({ marcaId: id }) };
export const rutSchemas = { params: z.object({ rut: z.string().trim().min(1).max(15) }) };
