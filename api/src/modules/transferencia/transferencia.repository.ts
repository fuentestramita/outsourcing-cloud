import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { TipoTransferencia } from './transferencia.config.js';

const PROC = {
  datos: 'spTraeDatosTransferencia_v2',
  guardar: 'spInsertTransferenciaBanco',
  existeAlzamiento: 'spExisteAlzamiento',
  tiposVehiculo: 'spListaTipoVehiculo',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

// spTraeDatosTransferencia_v2 (db/scripts/046).
export const filaTransferencia = z.object({
  DesdePrimeraInscripcion: z.boolean(),
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  PPUDV: texto,
  NroOperacion: texto,
  NroSolicitudRNVM: numero,
  FechaIngresoRNVM: texto,
  EstadoRNVMID: numero,
  NroFactura: numero,
  FechaRecepcionBanco: texto,
  TieneInscripcionOriginal: bit,
  EstaEntregado: bit,
  TipoVehiculoID: numero,
  MarcaID: numero,
  ModeloID: numero,
  AnoFabricacion: numero,
  NroMotor: texto,
  NroChasis: texto,
  Color: texto,
  NroSerieVin: texto,
  TipoDocumentoID: numero,
  NroDocumento: numero,
  LugarDocumento: texto,
  FechaDocumento: texto,
  EmisorDocumento: texto,
  RutEmisorDocumento: texto,
  PrecioVenta: numero,
  DerechoMunicipal: numero,
  AvaluoFiscal: numero,
  NotarioID: numero,
  RutPropietarioActual: texto,
  NombreRazonSocialPropietarioActual: texto,
  DireccionPropietarioActual: texto,
  NumeroDireccionPropietarioActual: texto,
  ComplementoDireccionPropietarioActual: texto,
  ComunaPropietarioActual: texto,
  CiudadPropietarioActual: texto,
  RutAdquirente: texto,
  NombreRazonSocialAdquirente: texto,
  DireccionAdquirente: texto,
  NumeroDireccionAdquirente: texto,
  ComplementoDireccionAdquirente: texto,
  ComunaAdquirente: texto,
  CiudadAdquirente: texto,
  ClaveCorreo: texto,
  FechaDigitado: texto,
  TieneListadoTR: bit,
  Material: texto,
  IndicarAlerta: bit,
  CorrelativoEntrega: numero,
  Comentario: texto,
  ReenviarLimbo: bit,
  Oficina: texto,
  ObservacionesLimbo: texto,
  EstadoAlzamiento: texto,
  Folio: numero,
  FechaSolicitudRNVM: texto,
  Limitaciones: bit,
  ZonaFranca: bit,
  MeraTenencia: bit,
  PreTransRUTProActual: texto,
  Origen: texto,
  RechazoPrimera: bit,
  ValorNotaria: numero,
  ValorTramita: numero,
  ValorTransferencia: numero,
  ValorCAV: numero,
  ValorAlzamientoTransferencia: numero,
  ValorDespachoCorreo: numero,
  CodigoCliente: texto,
  ImpuestoTGR: numero,
  OficinaSolicitudMT: texto,
  NroSolicitudMT: numero,
  FechaSolicitudMT: texto,
  CodigoDespachoCorreo: texto,
  EstadoEntrega: bit,
  ObservacionCorreoID: numero,
  ImprimirParaDespachoCorreo: bit,
  Contacto: texto,
  TelefonoContacto: texto,
  EmailContacto: texto,
  SolicitudTransferencia: bit,
  SolicitudAlzamiento: bit,
  FacturaTransferencia: bit,
  CertificadoAnotacionesVigentes: bit,
  PagoF23TGR: bit,
  BoletaNotaria: bit,
  CesionDerechos: bit,
  FechaEntSolicitudMT: texto,
  NroEntSolicitudMT: numero,
  OficinaEntSolicitudMT: texto,
  SolicitaDespacho: bit,
  RutCliente: texto,
  RazonSocialCliente: texto,
  VctoCtoL: texto,
  DomicilioCliente: texto,
  NumDomicilioCliente: texto,
  ComplementoCliente: texto,
  ComunaCliente: texto,
  CiudadCliente: texto,
  ContactoTransferencia: texto,
  TelefonoContactoTransferencia: texto,
  EMailContactoTransferencia: texto,
  FotoCopiaRutBanco: bit,
  chkCertificadoCombustibles: bit,
  chkCertificadoLeasing: bit,
  chkDetalleValores: bit,
  chkPadron: bit,
  chkCompraVenta: bit,
  chkOrdenJudicial: bit,
  chkRut: bit,
  chkEC: bit,
  F88: bit,
  ValorF88: numero,
  FechaEntrega: texto,
  FechaPadron: texto,
  AnoFiltro: numero,
  Multas: bit,
  Ejecutivo: texto,
  Sucursal: texto,
  NroValija: numero,
  EntregaValija: bit,
  FechaEntregaValija: texto,
});

export type TransferenciaRow = z.infer<typeof filaTransferencia>;

/** What spInsertTransferenciaBanco stores, already as the procedure expects it. */
export interface GuardarTransferencia {
  /** -1 = new. */
  id: number;
  tipo: TipoTransferencia['codigo'];
  clienteId: number;
  ppu: string;
  nroOperacion: string | null;
  nroSolicitudRnvm: number | null;
  fechaIngresoRnvm: string | null;
  estadoId: number;
  nroFactura: number | null;
  fechaRecepcionBanco: string | null;
  inscripcionOriginal: boolean;
  estaEntregado: boolean;
  tipoVehiculoId: number;
  marcaId: number;
  modeloId: number | null;
  anoFabricacion: number | null;
  color: string | null;
  nroMotor: string | null;
  nroChasis: string | null;
  tipoDocumentoId: number;
  nroDocumento: number | null;
  lugarDocumento: string | null;
  fechaDocumento: string | null;
  emisorDocumento: string | null;
  rutEmisor: string | null;
  precioVenta: number | null;
  derechoMunicipal: number | null;
  notarioId: number;
  rutPropietarioActual: string | null;
  razonSocialPropietarioActual: string | null;
  rutAdquirente: string | null;
  razonSocialAdquirente: string | null;
  direccionAdquirente: string | null;
  nroDireccionAdquirente: string | null;
  complementoAdquirente: string | null;
  claveCorreo: string | null;
  pdf: string;
  direccionPropietarioActual: string | null;
  nroDireccionPropietarioActual: string | null;
  complementoPropietarioActual: string | null;
  comunaPropietarioActual: string | null;
  ciudadPropietarioActual: string | null;
  comunaAdquirente: string | null;
  ciudadAdquirente: string | null;
  entregaListado: boolean;
  avaluoFiscal: number | null;
  material: string | null;
  avisoCav: boolean;
  comentario: string | null;
  correlativo: number | null;
  reenviarLimbo: boolean | null;
  oficina: string | null;
  observacionesLimbo: string | null;
  folio: number | null;
  fechaSolicitud: string | null;
  limitaciones: boolean;
  zonaFranca: boolean;
  meraTenencia: boolean;
  propietarioActual: string | null;
  origen: string | null;
  rechazoPrimera: boolean;
  valorNotaria: number | null;
  valorTramita: number | null;
  valorTransferencia: number | null;
  valorCav: number | null;
  valorAlzamiento: number;
  valorDespachoCorreo: number | null;
  ppuDv: string | null;
  codigoCliente: string | null;
  impuestoTgr: number | null;
  oficinaSolicitudMt: string | null;
  nroSolicitudMt: number | null;
  fechaSolicitudMt: string | null;
  nroSerieVin: string | null;
  codigoDespachoCorreo: string | null;
  estadoEntrega: boolean;
  observacionCorreoId: number;
  imprimirParaDespacho: boolean;
  contacto: string | null;
  telefonoContacto: string | null;
  solicitudTransferencia: boolean;
  solicitudAlzamiento: boolean;
  facturaTransferencia: boolean;
  certificadoAnotaciones: boolean;
  pagoF23Tgr: boolean;
  boletaNotaria: boolean;
  cesionDerechos: boolean;
  entOficinaSolicitudMt: string | null;
  entNroSolicitudMt: number | null;
  entFechaSolicitudMt: string | null;
  emailContacto: string | null;
  solicitaDespacho: boolean;
  rutCliente: string | null;
  razonSocialCliente: string | null;
  vencimientoContrato: string | null;
  domicilioCliente: string | null;
  numDomicilioCliente: string | null;
  complementoCliente: string | null;
  comunaCliente: string | null;
  ciudadCliente: string | null;
  contactoCliente: string | null;
  telefonoContactoCliente: string | null;
  emailContactoCliente: string | null;
  fotocopiaRutBanco: boolean;
  certificadoCombustibles: boolean;
  certificadoLeasing: boolean;
  detalleValores: boolean;
  padron: boolean;
  compraVenta: boolean;
  ordenJudicial: boolean;
  chkRut: boolean;
  chkEc: boolean;
  chkF88: boolean;
  valorF88: number | null;
  fechaPadron: string | null;
  anoFiltro: number;
  multas: boolean;
  sucursal: string | null;
  ejecutivo: string | null;
  nroValija: number | null;
  entregaValija: boolean;
  fechaEntregaValija: string | null;
}

export interface Opcion {
  id: number;
  nombre: string;
}

export interface TransferenciaRepository {
  /**
   * The Transferencia of the client with that plate or, without one, the data of its Primera
   * Inscripción (DesdePrimeraInscripcion, MaestroID -1).
   */
  datos(
    clienteId: number,
    ppu: string,
    tipo: TipoTransferencia['codigo'],
  ): Promise<TransferenciaRow | null>;
  /** Returns the Status of the procedure: the ID saved, -100 (plate taken) or another code. */
  guardar(datos: GuardarTransferencia): Promise<number>;
  existeAlzamiento(clienteId: number, ppu: string): Promise<boolean>;
  tiposVehiculo(): Promise<Opcion[]>;
}

const statusSchema = z.object({ Status: z.coerce.number().int() });
const filaMaestro = z.object({ MaestroID: z.coerce.number().int() });
const filaTipoVehiculo = z.object({
  TipoVehiculoID: z.coerce.number().int(),
  TipoVehiculo: texto,
});

export function createTransferenciaRepository(db: ProcExecutor): TransferenciaRepository {
  return {
    async datos(clienteId, ppu, tipo) {
      const { rows } = await execProc<unknown>(db, PROC.datos, {
        ClienteID: { type: ID, value: clienteId },
        PPU: { type: sql.VarChar(8), value: ppu },
        TipoSolicitudID: { type: sql.VarChar(1), value: tipo },
      });
      // As the ASP, the first row (the procedure orders them by MaestroID).
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.datos, filaTransferencia, fila);
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: ID, value: d.clienteId },
          MaestroID: { type: ID, value: d.id },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          TipoSolicitudID: { type: sql.VarChar(1), value: d.tipo },
          NroSolicitudRNVM: { type: ID, value: d.nroSolicitudRnvm },
          FechaIngresoRNVM: { type: sql.VarChar(10), value: d.fechaIngresoRnvm },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          NroFactura: { type: ID, value: d.nroFactura },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          TieneInscripcionOriginal: { type: sql.Bit, value: d.inscripcionOriginal },
          EstaEntregado: { type: sql.Bit, value: d.estaEntregado },
          LimitacionID: { type: sql.VarChar(2), value: 'NN' },
          TipoVehiculoID: { type: ID, value: d.tipoVehiculoId },
          MarcaID: { type: ID, value: d.marcaId },
          ModeloID: { type: ID, value: d.modeloId },
          AnoFabricacion: { type: sql.SmallInt, value: d.anoFabricacion },
          Color: { type: sql.VarChar(50), value: d.color },
          NroMotor: { type: sql.VarChar(255), value: d.nroMotor },
          NroChasis: { type: sql.VarChar(255), value: d.nroChasis },
          TipoDocumento: { type: ID, value: d.tipoDocumentoId },
          NroDocumento: { type: ID, value: d.nroDocumento },
          LugarDocumento: { type: sql.VarChar(255), value: d.lugarDocumento },
          FechaDocumento: { type: sql.VarChar(10), value: d.fechaDocumento },
          EmisorDocumento: { type: sql.VarChar(255), value: d.emisorDocumento },
          RutEmisorDocumento: { type: sql.VarChar(13), value: d.rutEmisor },
          PrecioVenta: { type: sql.Float, value: d.precioVenta },
          DerechoMunicipal: { type: sql.Float, value: d.derechoMunicipal },
          NotarioID: { type: ID, value: d.notarioId },
          RutPropietarioActual: { type: sql.VarChar(13), value: d.rutPropietarioActual },
          NombreRazonSocialPropietarioActual: {
            type: sql.VarChar(500),
            value: d.razonSocialPropietarioActual,
          },
          RutAdquirente: { type: sql.VarChar(13), value: d.rutAdquirente },
          NombreRazonSocialAdquirente: { type: sql.VarChar(500), value: d.razonSocialAdquirente },
          DireccionAdquirente: { type: sql.VarChar(255), value: d.direccionAdquirente },
          NumeroDireccionAdquirente: { type: sql.VarChar(10), value: d.nroDireccionAdquirente },
          ComplementoDireccionAdquirente: {
            type: sql.VarChar(128),
            value: d.complementoAdquirente,
          },
          ClaveCorreo: { type: sql.VarChar(50), value: d.claveCorreo },
          URLPdf: { type: sql.VarChar(1024), value: d.pdf },
          DireccionPropietarioActual: {
            type: sql.VarChar(255),
            value: d.direccionPropietarioActual,
          },
          NumeroDireccionPropietarioActual: {
            type: sql.VarChar(10),
            value: d.nroDireccionPropietarioActual,
          },
          ComplementoDireccionPropietarioActual: {
            type: sql.VarChar(128),
            value: d.complementoPropietarioActual,
          },
          ComunaPropietarioActual: { type: sql.VarChar(255), value: d.comunaPropietarioActual },
          CiudadPropietarioActual: { type: sql.VarChar(255), value: d.ciudadPropietarioActual },
          ComunaAdquirente: { type: sql.VarChar(255), value: d.comunaAdquirente },
          CiudadAdquirente: { type: sql.VarChar(255), value: d.ciudadAdquirente },
          TieneListadoTR: { type: sql.Bit, value: d.entregaListado },
          AvaluoFiscal: { type: sql.Float, value: d.avaluoFiscal },
          Material: { type: sql.VarChar(128), value: d.material },
          AvisoCAV: { type: sql.Bit, value: d.avisoCav },
          Observaciones: { type: sql.VarChar(1128), value: d.comentario },
          Correlativo: { type: sql.Int, value: d.correlativo },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          Oficina: { type: sql.VarChar(20), value: d.oficina },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          Folio: { type: ID, value: d.folio },
          FechaSolicitud: { type: sql.VarChar(10), value: d.fechaSolicitud },
          Limitaciones: { type: sql.Bit, value: d.limitaciones },
          ZonaFranca: { type: sql.Bit, value: d.zonaFranca },
          MeraTenencia: { type: sql.Bit, value: d.meraTenencia },
          PropietarioActual: { type: sql.VarChar(50), value: d.propietarioActual },
          Origen: { type: sql.VarChar(50), value: d.origen },
          RechazoPrimera: { type: sql.Bit, value: d.rechazoPrimera },
          ValorNotaria: { type: sql.Float, value: d.valorNotaria },
          ValorTramita: { type: sql.Float, value: d.valorTramita },
          ValorTransferencia: { type: sql.Float, value: d.valorTransferencia },
          ValorCAV: { type: sql.Float, value: d.valorCav },
          ValorAlzamientoTransferencia: { type: sql.Float, value: d.valorAlzamiento },
          ValordespachoCorreo: { type: sql.Float, value: d.valorDespachoCorreo },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          CodigoCliente: { type: sql.VarChar(20), value: d.codigoCliente },
          ImpuestoTGR: { type: sql.Decimal(10, 3), value: d.impuestoTgr },
          OficinaSolicitudMT: { type: sql.VarChar(20), value: d.oficinaSolicitudMt },
          NroSolicitudMT: { type: sql.Decimal(15, 0), value: d.nroSolicitudMt },
          FechaSolicitudMT: { type: sql.VarChar(10), value: d.fechaSolicitudMt },
          NroSerieVin: { type: sql.VarChar(50), value: d.nroSerieVin },
          CodigoDespachoCorreo: { type: sql.VarChar(50), value: d.codigoDespachoCorreo },
          EstadoEntrega: { type: sql.Bit, value: d.estadoEntrega },
          ObservacionCorreoID: { type: sql.SmallInt, value: d.observacionCorreoId },
          ImprimirParaDespachoCorreo: { type: sql.Bit, value: d.imprimirParaDespacho },
          Contacto: { type: sql.VarChar(128), value: d.contacto },
          TelefonoContacto: { type: sql.VarChar(15), value: d.telefonoContacto },
          chkSolicitudTransferencia: { type: sql.Bit, value: d.solicitudTransferencia },
          chkSolicitudAlzamiento: { type: sql.Bit, value: d.solicitudAlzamiento },
          chkFacturaTransferencia: { type: sql.Bit, value: d.facturaTransferencia },
          chkCertificadoAnotacionesVigentes: { type: sql.Bit, value: d.certificadoAnotaciones },
          chkPagoF23TGR: { type: sql.Bit, value: d.pagoF23Tgr },
          chkBoletaNotaria: { type: sql.Bit, value: d.boletaNotaria },
          chkCesionDerechos: { type: sql.Bit, value: d.cesionDerechos },
          OficinaEntSolicitudMT: { type: sql.VarChar(49), value: d.entOficinaSolicitudMt },
          NroEntSolicitudMT: { type: sql.Decimal(20, 0), value: d.entNroSolicitudMt },
          FechaEntSolicitudMT: { type: sql.VarChar(10), value: d.entFechaSolicitudMt },
          EmailContacto: { type: sql.VarChar(128), value: d.emailContacto },
          SolicitaDespacho: { type: sql.Bit, value: d.solicitaDespacho },
          RutCliente: { type: sql.VarChar(13), value: d.rutCliente },
          RazonSocialCliente: { type: sql.VarChar(500), value: d.razonSocialCliente },
          VencimientoContrato: { type: sql.VarChar(10), value: d.vencimientoContrato },
          DomicilioCliente: { type: sql.VarChar(255), value: d.domicilioCliente },
          NumDomicilioCliente: { type: sql.VarChar(10), value: d.numDomicilioCliente },
          ComplementoCliente: { type: sql.VarChar(128), value: d.complementoCliente },
          ComunaCliente: { type: sql.VarChar(255), value: d.comunaCliente },
          CiudadCliente: { type: sql.VarChar(255), value: d.ciudadCliente },
          ContactoTransferencia: { type: sql.VarChar(128), value: d.contactoCliente },
          TelefonoContactoTranferencia: { type: sql.VarChar(50), value: d.telefonoContactoCliente },
          EmailContactoTransferencia: { type: sql.VarChar(128), value: d.emailContactoCliente },
          chkFotocopiaRUTBanco: { type: sql.Bit, value: d.fotocopiaRutBanco },
          chkCertificadoCombustibles: { type: sql.Bit, value: d.certificadoCombustibles },
          chkCertificadoLeasing: { type: sql.Bit, value: d.certificadoLeasing },
          chkDetalleValores: { type: sql.Bit, value: d.detalleValores },
          chkPadron: { type: sql.Bit, value: d.padron },
          chkCompraVenta: { type: sql.Bit, value: d.compraVenta },
          chkOrdenJudicial: { type: sql.Bit, value: d.ordenJudicial },
          chkRut: { type: sql.Bit, value: d.chkRut },
          chkEC: { type: sql.Bit, value: d.chkEc },
          F88: { type: sql.Bit, value: d.chkF88 },
          ValorF88: { type: sql.Decimal(10, 2), value: d.valorF88 },
          FechaPadron: { type: sql.VarChar(10), value: d.fechaPadron },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
          optMultas: { type: sql.Bit, value: d.multas },
          txtSucursal: { type: sql.VarChar(100), value: d.sucursal },
          txtEjecutivo: { type: sql.VarChar(100), value: d.ejecutivo },
          txtNroValija: { type: sql.Decimal(10, 0), value: d.nroValija },
          chkEntregaValija: { type: sql.Bit, value: d.entregaValija },
          FechaEntregaValija: { type: sql.VarChar(10), value: d.fechaEntregaValija },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusSchema, output).Status;
    },

    async existeAlzamiento(clienteId, ppu) {
      const { rows } = await execProc<unknown>(db, PROC.existeAlzamiento, {
        ClienteID: { type: ID, value: clienteId },
        PPU: { type: sql.VarChar(8), value: ppu },
      });
      const [fila] = rows;
      return fila !== undefined && parseRow(PROC.existeAlzamiento, filaMaestro, fila).MaestroID > 0;
    },

    async tiposVehiculo() {
      const { rows } = await execProc(db, PROC.tiposVehiculo, {});
      return rows.map((value) => {
        const f = parseRow(PROC.tiposVehiculo, filaTipoVehiculo, value);
        return { id: f.TipoVehiculoID, nombre: f.TipoVehiculo?.trim() ?? '' };
      });
    },
  };
}
