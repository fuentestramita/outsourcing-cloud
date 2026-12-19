import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spTraeDatosPrimeraInscripcion_v2',
  guardar: 'spInsertPrimeraInscripcion',
  eliminar: 'spDeletePrimeraInscripcion',
  leerDespacho: 'spSelectDespacho',
  guardarDespacho: 'spInsertDespacho',
  validaMotor: 'spSELValidaMotor',
  validaChasis: 'spSELValidaChasis',
  cargaDespacho: 'spDatosCargaDespacho',
  observacionesCorreo: 'sp_selectObservacionesCorreo',
  marcas: 'spListaMarca',
  modelos: 'spListaModelosPorMarca',
  cit: 'spBuscaCodigoCIT',
  direccion: 'spTraeUltimaDireccionCliente_v2',
  persona: 'spSelDatosPersona',
} as const;

/** Lists of the form (createCombo of the ASP calls spCMB<name>). */
export const LISTAS = {
  estados: 'spCMBEstado',
  observacionesEntrega: 'spCMBObsEntrega',
  tiposVehiculo: 'spCMBTipoVehiculo',
  unidadesCarga: 'spCMBUnidadCarga',
  combustibles: 'spCMBCombustible',
  unidadesPotencia: 'spCMBUnidadPotencia',
  carrocerias: 'spCMBCarroceria',
  tiposDocumento: 'spCMBTipoDocumento',
} as const;

export type Lista = keyof typeof LISTAS;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

// spTraeDatosPrimeraInscripcion_v2 (db/scripts/045).
export const filaPrimeraInscripcion = z.object({
  MaestroID: z.coerce.number().int(),
  NroSolicitudRNVM: numero,
  PPU: texto,
  PPUDV: texto,
  FechaSolicitudRNVM: texto,
  NroOperacion: texto,
  NroFactura: numero,
  FechaRecepcionBanco: texto,
  ObservacionID: numero,
  NroPlacas: numero,
  TieneFacturaOriginal: z.boolean(),
  TieneInscripcionOriginal: z.boolean(),
  TieneCopias: z.boolean(),
  TieneNroPlaca: z.boolean(),
  EstadoRNVMID: numero,
  FechaIngresoRNVM: texto,
  Oficina: texto,
  TipoVehiculoID: numero,
  MarcaID: numero,
  ModeloID: numero,
  AnoFabricacion: numero,
  Color: texto,
  NroPuertas: numero,
  NroAsientos: numero,
  Carga: numero,
  UnidadCargaID: numero,
  NroMotor: texto,
  NroChasis: texto,
  NroSerieVIN: texto,
  NroVIN: texto,
  CombustibleID: numero,
  PesoBruto: numero,
  UnidadPesoID: numero,
  Traccion: texto,
  PotenciaMotor: texto,
  UnidadPotenciaID: numero,
  TipoTraccion: texto,
  CarroceriaID: numero,
  OtraCarroceria: texto,
  NroEjesDisponibles: texto,
  RutAdquirente: texto,
  NombreRazonSocialAdquirente: texto,
  NombresAdquirente: texto,
  DireccionAdquirente: texto,
  NumeroDireccionAdquirente: texto,
  ComplementoDireccionAdquirente: texto,
  ComunaAdquirente: texto,
  CiudadAdquirente: texto,
  TipoDocumentoID: numero,
  NaturalezaAdquisicion: texto,
  NroDocumento: numero,
  LugarDocumento: texto,
  FechaDocumento: texto,
  EmisorDocumento: texto,
  RutEmisorDocumento: texto,
  Acreedor: texto,
  FechaDigitado: texto,
  TieneListadoPI: z.boolean(),
  Comentario: texto,
  CorrelativoEntrega: numero,
  ReenviarLimbo: bit,
  PrecioVenta: numero,
  ObservacionesLimbo: texto,
  Folio: numero,
  EstadoMT: texto,
  RutCliente: texto,
  RazonSocialCliente: texto,
  ValorInscripcion: numero,
  ValorTramita: numero,
  RazonSocialProveedor: texto,
  DomicilioCliente: texto,
  NumDomicilioCliente: texto,
  ComplementoCliente: texto,
  ComunaCliente: texto,
  CiudadCliente: texto,
  NroOperacionMT: texto,
  ValorNotaria: numero,
  VencimientoContrato: texto,
  ClaveCorreo: texto,
  CodigoCliente: texto,
  TieneTAG: bit,
  FechaIngresoTAG: texto,
  CodigoDespachoCorreo: texto,
  EstadoEntrega: bit,
  ObservacionCorreoID: numero,
  ImprimirParaDespachoCorreo: bit,
  Contacto: texto,
  TelefonoContacto: texto,
  EMailContacto: texto,
  chkFotocopiaLegalizada: bit,
  chkFotocopiaLegalizadaDI: bit,
  chk1U: bit,
  chk2U: bit,
  chk3U: bit,
  chk4U: bit,
  chkSolicitudPrimera: bit,
  chkCertificadoLeasing: bit,
  chkCertificadoCombustibles: bit,
  chkContratoTelevia: bit,
  chkConvenioPAC: bit,
  chkDispositivoTelevia: bit,
  chkContratoLeasing: bit,
  chkPadron: bit,
  PendienteContrato: bit,
  PendienteAnotacionMeratenencia: bit,
  DespachoExterno: bit,
  FotocopiaLegalizadaNotaCredito: bit,
  FotocopiaLegalizadaCert5594: bit,
  ValorDespachoCorreo: numero,
  FotocopiaRUTBanco: bit,
  SolicitaDespacho: bit,
  FechaRecepcionPadron: texto,
  chkRUT: bit,
  chkEC: bit,
  chkCI: bit,
  NetoFactura: numero,
  IvaFactura: numero,
  CodigoCit: texto,
  InformativoSeguro: bit,
  F88: bit,
  ValorF88: numero,
  FechaEntregaCorreo: texto,
  ImprimirParaDespachoPadron: bit,
  SolicitaDespachoPadron: bit,
  CodigoDespachoPadron: texto,
  EstadoEntregaPadron: bit,
  ObservacionDespachoPadronID: numero,
  FechaEntregaPadron: texto,
  FechaRecepcionPadronP: texto,
  chkPlacas: z.boolean(),
  Origen: texto,
  FechaPadron: texto,
  AnoFiltro: numero,
  ValorTAG: numero,
  RutRepresentanteLegal: texto,
  NombreRepresentanteLegal: texto,
  NroValija: numero,
  EntregaValija: bit,
  Sucursal: texto,
  Ejecutivo: texto,
});

export type PrimeraInscripcionRow = z.infer<typeof filaPrimeraInscripcion>;

// spSelectDespacho: a row of MaestroDocumentos.
const filaDespacho = z.object({
  MaestroDocumentoID: z.coerce.number().int(),
  Origen: texto,
  Placas: bit,
  Tag: bit,
  Padron: bit,
  Certificados: bit,
  SOAP: bit,
  SolicitaDespacho: bit,
  ImprimirEntrega: bit,
  EstadoEntrega: bit,
  PDFEntrega: texto,
  Observaciones: texto,
  FechaRecepcionBanco: texto,
  FechaEntregaCorreo: texto,
  CodigoDespachoCorreo: texto,
  FechaRecepcionCHXP: texto,
  FechaEntregaChilexpress: texto,
  CodigoDespachoCHXP: texto,
  PDFEntregaCHXP: texto,
});

export type DespachoRow = z.infer<typeof filaDespacho>;

/** What spInsertDespacho stores (a row of MaestroDocumentos; -1 = new). */
export type GuardarDespacho = Omit<DespachoRow, 'MaestroDocumentoID'> & {
  MaestroDocumentoID: number;
  MaestroID: number;
  NroDespacho: number;
};

const filaValida = z.object({
  Cliente: texto,
  NroFactura: numero,
  NroChasis: texto,
  nroVin: texto,
  NroOperacion: texto,
});

export type ValidaRow = z.infer<typeof filaValida>;

const filaCargaDespacho = z.object({
  // Only Transferencia shows it.
  RutCliente: texto.optional(),
  NombreRazonSocialCliente: texto,
  Direccion: texto,
  Comuna: texto,
  Ciudad: texto,
  Contacto: texto,
  TelefonoContacto: texto,
  EmailContacto: texto,
});

export type CargaDespachoRow = z.infer<typeof filaCargaDespacho>;

const filaLista = z.object({ Valor: z.coerce.number().int(), Texto: texto });
const filaObservacionCorreo = z.object({
  ObservacionCorreoID: z.coerce.number().int(),
  Observacion: texto,
});
const filaMarca = z.object({ MarcaID: z.coerce.number().int(), Marca: texto });
const filaModelo = z.object({ ModeloID: z.coerce.number().int(), Modelo: texto });
const filaCit = z.object({
  MarcaID: numero,
  ModeloID: numero,
  TipoVehiculoID: numero,
  CARGA: numero,
  ASIENTOS: numero,
});

export type CitRow = z.infer<typeof filaCit>;

const filaDireccion = z.object({
  RAZONSOCIAL: texto,
  DIRECCION: texto,
  NUMERO: texto,
  COMPLEMENTO: texto,
  COMUNA: texto,
  CIUDAD: texto,
});

export type DireccionRow = z.infer<typeof filaDireccion>;

/*
 * spSelDatosPersona returns NombreRazonSocial twice (the person and, last, its legal
 * representative): the driver gives both values in an array.
 */
const filaPersona = z.object({
  chkRUT: bit,
  chkCI: bit,
  chkEC: bit,
  RutRepresentanteLegal: texto,
  NombreRazonSocial: z.union([texto, z.array(texto)]),
});

export interface PersonaRow {
  chkRut: boolean;
  chkCi: boolean;
  chkEc: boolean;
  rutRepresentanteLegal: string | null;
  nombreRepresentanteLegal: string | null;
}

export interface Opcion {
  id: number;
  nombre: string;
}

/** What spInsertPrimeraInscripcion stores, already as the procedure expects it. */
export interface GuardarPrimeraInscripcion {
  /** -1 = new. */
  id: number;
  clienteId: number;
  nroSolicitud: number | null;
  ppu: string;
  fechaSolicitudRnvm: string | null;
  nroOperacion: string | null;
  nroFactura: number | null;
  fechaRecepcionBanco: string | null;
  observacionEntregaId: number | null;
  nroPlacas: number | null;
  tieneFacturaOriginal: boolean;
  tieneInscripcionOriginal: boolean;
  tieneCopias: boolean;
  tieneNroPlaca: boolean;
  estadoId: number | null;
  fechaIngresoRnvm: string | null;
  oficina: string | null;
  tipoVehiculoId: number | null;
  marcaId: number | null;
  modeloId: number | null;
  anoFabricacion: number | null;
  color: string | null;
  nroPuertas: number | null;
  nroAsientos: number | null;
  carga: number | null;
  unidadCargaId: number | null;
  nroMotor: string | null;
  nroChasis: string | null;
  nroSerie: string | null;
  nroVin: string | null;
  combustibleId: number | null;
  pesoBruto: number | null;
  unidadPesoId: number | null;
  traccion: string | null;
  potenciaMotor: string | null;
  unidadPotenciaId: number | null;
  tipoTraccion: string | null;
  carroceriaId: number | null;
  otraCarroceria: string | null;
  nroEjes: string | null;
  rut: string | null;
  razonSocial: string | null;
  nombres: string | null;
  domicilio: string | null;
  numDomicilio: string | null;
  complemento: string | null;
  comuna: string | null;
  ciudad: string | null;
  tipoDocumentoId: number | null;
  naturalezaAdquisicion: string | null;
  causa: number | null;
  lugarDocumento: string | null;
  fechaDocumento: string | null;
  autorizante: string | null;
  rutEmisor: string | null;
  acreedor: string | null;
  fechaDigitado: string | null;
  pdf: string;
  entregaListado: boolean;
  comentario: string | null;
  correlativo: number | null;
  reenviarLimbo: boolean | null;
  precioVenta: number | null;
  observacionesLimbo: string | null;
  folio: number | null;
  rutCliente: string | null;
  razonSocialCliente: string | null;
  valorInscripcion: number | null;
  valorTramita: number | null;
  razonSocialProveedor: string | null;
  domicilioCliente: string | null;
  numDomicilioCliente: string | null;
  complementoCliente: string | null;
  comunaCliente: string | null;
  ciudadCliente: string | null;
  valorNotaria: number | null;
  ppuDv: string | null;
  vencimientoContrato: string | null;
  claveCorreo: string | null;
  codigoCliente: string | null;
  tieneTag: boolean;
  codigoDespachoCorreo: string | null;
  estadoEntrega: boolean;
  observacionCorreoId: number | null;
  imprimirParaDespacho: boolean;
  contacto: string | null;
  telefonoContacto: string | null;
  fotocopiaLegalizada: boolean | null;
  fotocopiaLegalizadaDi: boolean | null;
  chk1U: boolean;
  chk2U: boolean;
  chk3U: boolean;
  chk4U: boolean;
  solicitudPrimera: boolean;
  certificadoLeasing: boolean;
  certificadoCombustibles: boolean;
  contratoTelevia: boolean;
  convenioPac: boolean;
  dispositivoTelevia: boolean;
  contratoLeasing: boolean;
  padron: boolean;
  emailContacto: string | null;
  pendienteContrato: boolean;
  pendienteAnotacionMeratenencia: boolean;
  despachoExterno: boolean;
  fotocopiaLegalizadaNotaCredito: boolean | null;
  fotocopiaLegalizadaCert5594: boolean;
  valorDespachoCorreo: number | null;
  fotocopiaRutBanco: boolean;
  solicitaDespacho: boolean;
  fechaRecepcionPadron: string | null;
  chkRut: boolean;
  chkEc: boolean;
  netoFactura: number | null;
  ivaFactura: number | null;
  codigoCit: string | null;
  informativoSeguro: boolean;
  chkF88: boolean;
  valorF88: number | null;
  imprimirParaDespachoPadron: boolean;
  solicitaDespachoPadron: boolean;
  codigoDespachoPadron: string | null;
  estadoEntregaPadron: boolean;
  observacionCorreoPadronId: number;
  fechaRecepcionPadronP: string | null;
  chkPlacas: boolean;
  origen: string | null;
  fechaPadron: string | null;
  anoFiltro: number;
  valorServicioTag: number | null;
  chkCi: boolean;
  rutRepresentanteLegal: string;
  nombreRepresentanteLegal: string;
  nroValija: number | null;
  entregaValija: boolean;
  sucursal: string | null;
  ejecutivo: string | null;
  fechaEntrega: string | null;
}

export interface FiltroPrimeraInscripcion {
  ppu?: string | undefined;
  factura?: number | undefined;
  rutFactura?: string | undefined;
}

export interface PrimeraInscripcionRepository {
  /** The Primeras Inscripciones of the client that match the filter of the screen. */
  buscar(clienteId: number, filtro: FiltroPrimeraInscripcion): Promise<PrimeraInscripcionRow[]>;
  porId(clienteId: number, id: number): Promise<PrimeraInscripcionRow | null>;
  /** Returns the Status of the procedure: the ID saved, or an error code (≤ 0). */
  guardar(datos: GuardarPrimeraInscripcion): Promise<number>;
  eliminar(id: number): Promise<number>;
  despacho(maestroId: number, nroDespacho: number): Promise<DespachoRow | null>;
  guardarDespacho(datos: GuardarDespacho): Promise<void>;
  validaMotor(
    marcaId: number,
    modeloId: number,
    motor: string,
    factura: number,
  ): Promise<ValidaRow[]>;
  validaChasis(
    marcaId: number,
    modeloId: number,
    chasis: string,
    factura: number,
  ): Promise<ValidaRow[]>;
  cargaDespacho(nroOperacion: string): Promise<CargaDespachoRow | null>;
  lista(nombre: Lista): Promise<Opcion[]>;
  observacionesCorreo(): Promise<Opcion[]>;
  marcas(): Promise<Opcion[]>;
  modelos(marcaId: number): Promise<Opcion[]>;
  cit(codigo: string): Promise<CitRow | null>;
  direccion(rut: string): Promise<DireccionRow | null>;
  persona(rut: string): Promise<PersonaRow | null>;
}

const statusSchema = z.object({ Status: z.coerce.number().int() });
const opcion = (id: number, nombre: string | null): Opcion => ({
  id,
  nombre: nombre?.trim() ?? '',
});

export function createPrimeraInscripcionRepository(db: ProcExecutor): PrimeraInscripcionRepository {
  const leer = async (
    clienteId: number,
    id: number,
    filtro: FiltroPrimeraInscripcion,
  ): Promise<PrimeraInscripcionRow[]> => {
    const { rows } = await execProc(db, PROC.datos, {
      ClienteID: { type: ID, value: clienteId },
      MaestroID: { type: ID, value: id },
      NroFactura: { type: ID, value: filtro.factura ?? -1 },
      RutEmisorDocumento: { type: sql.VarChar(13), value: filtro.rutFactura ?? '-1' },
      PPU: { type: sql.VarChar(8), value: filtro.ppu ?? '-1' },
    });
    return rows.map((value) => parseRow(PROC.datos, filaPrimeraInscripcion, value));
  };

  const validar =
    (proc: typeof PROC.validaMotor | typeof PROC.validaChasis, campo: 'NroMotor' | 'NroChasis') =>
    async (marcaId: number, modeloId: number, valor: string, factura: number) => {
      const { rows } = await execProc(db, proc, {
        MarcaID: { type: ID, value: marcaId },
        ModeloID: { type: ID, value: modeloId },
        [campo]: { type: sql.VarChar(50), value: valor },
        nroFactura: { type: ID, value: factura },
      });
      return rows.map((value) => parseRow(proc, filaValida, value));
    };

  return {
    buscar: (clienteId, filtro) => leer(clienteId, -1, filtro),

    async porId(clienteId, id) {
      const [fila] = await leer(clienteId, id, {});
      return fila ?? null;
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          MaestroID: { type: ID, value: d.id },
          ClienteID: { type: ID, value: d.clienteId },
          NroSolicitudRNVM: { type: ID, value: d.nroSolicitud },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          FechaSolicitudRNVM: { type: sql.VarChar(10), value: d.fechaSolicitudRnvm },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          NroFactura: { type: ID, value: d.nroFactura },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          ObservacionID: { type: ID, value: d.observacionEntregaId },
          NroPlacas: { type: sql.Int, value: d.nroPlacas },
          TieneFacturaOriginal: { type: sql.Bit, value: d.tieneFacturaOriginal },
          TieneInscripcionOriginal: { type: sql.Bit, value: d.tieneInscripcionOriginal },
          TieneCopias: { type: sql.Bit, value: d.tieneCopias },
          TieneNroPlaca: { type: sql.Bit, value: d.tieneNroPlaca },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          FechaIngresoRNVM: { type: sql.VarChar(10), value: d.fechaIngresoRnvm },
          Oficina: { type: sql.VarChar(1024), value: d.oficina },
          TipoVehiculoID: { type: ID, value: d.tipoVehiculoId },
          MarcaID: { type: ID, value: d.marcaId },
          ModeloID: { type: ID, value: d.modeloId },
          AnoFabricacion: { type: sql.Int, value: d.anoFabricacion },
          Color: { type: sql.VarChar(50), value: d.color },
          NroPuertas: { type: sql.Int, value: d.nroPuertas },
          NroAsientos: { type: sql.Int, value: d.nroAsientos },
          Carga: { type: ID, value: d.carga },
          UnidadCargaID: { type: ID, value: d.unidadCargaId },
          NroMotor: { type: sql.VarChar(255), value: d.nroMotor },
          NroChasis: { type: sql.VarChar(255), value: d.nroChasis },
          NroSerieVIN: { type: sql.VarChar(50), value: d.nroSerie },
          NroVIN: { type: sql.VarChar(50), value: d.nroVin },
          CombustibleID: { type: ID, value: d.combustibleId },
          PesoBruto: { type: ID, value: d.pesoBruto },
          UnidadPeso: { type: ID, value: d.unidadPesoId },
          Traccion: { type: sql.VarChar(4), value: d.traccion },
          PotenciaMotor: { type: sql.VarChar(50), value: d.potenciaMotor },
          UnidadPotenciaID: { type: ID, value: d.unidadPotenciaId },
          TipoTraccion: { type: sql.VarChar(50), value: d.tipoTraccion },
          CarroceriaID: { type: ID, value: d.carroceriaId },
          OtraCarroceria: { type: sql.VarChar(128), value: d.otraCarroceria },
          NroEjesDisponibles: { type: sql.VarChar(20), value: d.nroEjes },
          RutAdquirente: { type: sql.VarChar(13), value: d.rut },
          NombreRazonSocialAdquirente: { type: sql.VarChar(500), value: d.razonSocial },
          NombresAdquirente: { type: sql.VarChar(500), value: d.nombres },
          DireccionAdquirente: { type: sql.VarChar(255), value: d.domicilio },
          NumeroDireccionAdquirente: { type: sql.VarChar(10), value: d.numDomicilio },
          ComplementoDireccionAdquirente: { type: sql.VarChar(128), value: d.complemento },
          ComunaAdquirente: { type: sql.VarChar(255), value: d.comuna },
          CiudadAdquirente: { type: sql.VarChar(255), value: d.ciudad },
          TipoDocumentoID: { type: ID, value: d.tipoDocumentoId },
          NaturalezaAdquisicion: { type: sql.VarChar(255), value: d.naturalezaAdquisicion },
          NroDocumento: { type: ID, value: d.causa },
          LugarDocumento: { type: sql.VarChar(255), value: d.lugarDocumento },
          FechaDocumento: { type: sql.VarChar(10), value: d.fechaDocumento },
          EmisorDocumento: { type: sql.VarChar(255), value: d.autorizante },
          RutEmisorDocumento: { type: sql.VarChar(13), value: d.rutEmisor },
          Acreedor: { type: sql.VarChar(255), value: d.acreedor },
          FechaDigitado: { type: sql.VarChar(10), value: d.fechaDigitado },
          URLPdf: { type: sql.VarChar(1024), value: d.pdf },
          TieneListadoPI: { type: sql.Bit, value: d.entregaListado },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'P' },
          LimitacionID: { type: sql.VarChar(2), value: 'NN' },
          Comentario: { type: sql.VarChar(2048), value: d.comentario },
          Correlativo: { type: ID, value: d.correlativo },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          PrecioVenta: { type: sql.Float, value: d.precioVenta },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          Folio: { type: ID, value: d.folio },
          RutCliente: { type: sql.VarChar(13), value: d.rutCliente },
          RazonSocialCliente: { type: sql.VarChar(500), value: d.razonSocialCliente },
          ValorInscripcion: { type: sql.Float, value: d.valorInscripcion },
          valorTramita: { type: sql.Float, value: d.valorTramita },
          RazonSocialProveedor: { type: sql.VarChar(500), value: d.razonSocialProveedor },
          DomicilioCliente: { type: sql.VarChar(255), value: d.domicilioCliente },
          NumDomicilioCliente: { type: sql.VarChar(10), value: d.numDomicilioCliente },
          ComplementoCliente: { type: sql.VarChar(128), value: d.complementoCliente },
          ComunaCliente: { type: sql.VarChar(255), value: d.comunaCliente },
          CiudadCliente: { type: sql.VarChar(255), value: d.ciudadCliente },
          ValorNotaria: { type: sql.Float, value: d.valorNotaria },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          VencimientoContrato: { type: sql.VarChar(10), value: d.vencimientoContrato },
          ClaveCorreo: { type: sql.VarChar(50), value: d.claveCorreo },
          CodigoCliente: { type: sql.VarChar(20), value: d.codigoCliente },
          TieneTAG: { type: sql.Bit, value: d.tieneTag },
          CodigoDespachoCorreo: { type: sql.VarChar(50), value: d.codigoDespachoCorreo },
          EstadoEntrega: { type: sql.Bit, value: d.estadoEntrega },
          ObservacionCorreoID: { type: sql.SmallInt, value: d.observacionCorreoId },
          ImprimirParaDespachoCorreo: { type: sql.Bit, value: d.imprimirParaDespacho },
          Contacto: { type: sql.VarChar(128), value: d.contacto },
          TelefonoContacto: { type: sql.VarChar(15), value: d.telefonoContacto },
          chkFotocopiaLegalizada: { type: sql.Bit, value: d.fotocopiaLegalizada },
          chkFotocopiaLegalizadaDI: { type: sql.Bit, value: d.fotocopiaLegalizadaDi },
          chk1U: { type: sql.Bit, value: d.chk1U },
          chk2U: { type: sql.Bit, value: d.chk2U },
          chk3U: { type: sql.Bit, value: d.chk3U },
          chk4U: { type: sql.Bit, value: d.chk4U },
          chkSolicitudPrimera: { type: sql.Bit, value: d.solicitudPrimera },
          chkCertificadoLeasing: { type: sql.Bit, value: d.certificadoLeasing },
          chkCertificadoCombustibles: { type: sql.Bit, value: d.certificadoCombustibles },
          chkContratoTelevia: { type: sql.Bit, value: d.contratoTelevia },
          chkConvenioPAC: { type: sql.Bit, value: d.convenioPac },
          chkDispositivoTelevia: { type: sql.Bit, value: d.dispositivoTelevia },
          chkContratoLeasing: { type: sql.Bit, value: d.contratoLeasing },
          chkPadron: { type: sql.Bit, value: d.padron },
          EMailContacto: { type: sql.VarChar(128), value: d.emailContacto },
          PendienteContrato: { type: sql.Bit, value: d.pendienteContrato },
          PendienteAnotacionMeratenencia: {
            type: sql.Bit,
            value: d.pendienteAnotacionMeratenencia,
          },
          DespachoExterno: { type: sql.Bit, value: d.despachoExterno },
          FotocopiaLegalizadaNotaCredito: {
            type: sql.Bit,
            value: d.fotocopiaLegalizadaNotaCredito,
          },
          FotocopiaLegalizadaCert5594: { type: sql.Bit, value: d.fotocopiaLegalizadaCert5594 },
          ValorDespachoCorreo: { type: sql.Float, value: d.valorDespachoCorreo },
          FotocopiaRUTBanco: { type: sql.Bit, value: d.fotocopiaRutBanco },
          SolicitaDespacho: { type: sql.Bit, value: d.solicitaDespacho },
          FechaRecepcionPadron: { type: sql.VarChar(10), value: d.fechaRecepcionPadron },
          chkRUT: { type: sql.Bit, value: d.chkRut },
          chkEC: { type: sql.Bit, value: d.chkEc },
          NetoFactura: { type: sql.Float, value: d.netoFactura },
          IVAFactura: { type: sql.Float, value: d.ivaFactura },
          CodigoCIT: { type: sql.VarChar(50), value: d.codigoCit },
          InformativoSeguro: { type: sql.Bit, value: d.informativoSeguro },
          chkF88: { type: sql.Bit, value: d.chkF88 },
          txtValorF88: { type: sql.Decimal(10, 2), value: d.valorF88 },
          ImprimirParaDespachoPadron: { type: sql.Bit, value: d.imprimirParaDespachoPadron },
          SolicitaDespachoPadron: { type: sql.Bit, value: d.solicitaDespachoPadron },
          CodigoDespachoCorreoPadron: { type: sql.VarChar(40), value: d.codigoDespachoPadron },
          EstadoEntregaPadron: { type: sql.Bit, value: d.estadoEntregaPadron },
          ObservacionCorreoPadronID: { type: sql.Int, value: d.observacionCorreoPadronId },
          FechaRecepcionPadronP: { type: sql.VarChar(10), value: d.fechaRecepcionPadronP },
          ChkPlacas: { type: sql.Bit, value: d.chkPlacas },
          Origen: { type: sql.VarChar(10), value: d.origen },
          FechaPadron: { type: sql.VarChar(10), value: d.fechaPadron },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
          cmbValorServicioTAG: { type: sql.Float, value: d.valorServicioTag },
          chkCI: { type: sql.Bit, value: d.chkCi },
          txtRutRepresentanteLegal: { type: sql.VarChar(15), value: d.rutRepresentanteLegal },
          txtNombreRepresentanteLegal: {
            type: sql.VarChar(255),
            value: d.nombreRepresentanteLegal,
          },
          txtNroValija: { type: sql.Decimal(10, 0), value: d.nroValija },
          chkEntregaValija: { type: sql.Bit, value: d.entregaValija },
          txtSucursal: { type: sql.VarChar(100), value: d.sucursal },
          txtEjecutivo: { type: sql.VarChar(100), value: d.ejecutivo },
          txtFechaEntrega: { type: sql.VarChar(10), value: d.fechaEntrega },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.guardar, statusSchema, output).Status;
    },

    async eliminar(id) {
      const { output } = await execProc(
        db,
        PROC.eliminar,
        { MaestroID: { type: ID, value: id } },
        { Status: sql.Int },
      );
      return parseRow(PROC.eliminar, statusSchema, output).Status;
    },

    async despacho(maestroId, nroDespacho) {
      const { rows } = await execProc<unknown>(db, PROC.leerDespacho, {
        MaestroID: { type: ID, value: maestroId },
        NroDespacho: { type: sql.SmallInt, value: nroDespacho },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.leerDespacho, filaDespacho, fila);
    },

    async guardarDespacho(d) {
      await execProc(
        db,
        PROC.guardarDespacho,
        {
          MaestroDocumentoID: { type: ID, value: d.MaestroDocumentoID },
          MaestroID: { type: ID, value: d.MaestroID },
          NroDespacho: { type: sql.SmallInt, value: d.NroDespacho },
          Origen: { type: sql.VarChar(50), value: d.Origen },
          Placas: { type: sql.Bit, value: d.Placas },
          Tag: { type: sql.Bit, value: d.Tag },
          Padron: { type: sql.Bit, value: d.Padron },
          Certificados: { type: sql.Bit, value: d.Certificados },
          SOAP: { type: sql.Bit, value: d.SOAP },
          SolicitaDespacho: { type: sql.Bit, value: d.SolicitaDespacho },
          ImprimirEntrega: { type: sql.Bit, value: d.ImprimirEntrega },
          EstadoEntrega: { type: sql.Bit, value: d.EstadoEntrega },
          PDFEntrega: { type: sql.VarChar(255), value: d.PDFEntrega },
          Observaciones: { type: sql.VarChar(500), value: d.Observaciones },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.FechaRecepcionBanco },
          FechaEntregaCorreo: { type: sql.VarChar(10), value: d.FechaEntregaCorreo },
          CodigoDespachoCorreo: { type: sql.VarChar(50), value: d.CodigoDespachoCorreo },
          FechaRecepcionCHXP: { type: sql.VarChar(10), value: d.FechaRecepcionCHXP },
          FechaEntregaChilexpress: { type: sql.VarChar(10), value: d.FechaEntregaChilexpress },
          CodigoDespachoCHXP: { type: sql.VarChar(50), value: d.CodigoDespachoCHXP },
          PDFEntregaCHXP: { type: sql.VarChar(255), value: d.PDFEntregaCHXP },
        },
        { status: ID },
      );
    },

    validaMotor: validar(PROC.validaMotor, 'NroMotor'),
    validaChasis: validar(PROC.validaChasis, 'NroChasis'),

    async cargaDespacho(nroOperacion) {
      const { rows } = await execProc<unknown>(db, PROC.cargaDespacho, {
        NOperacion: { type: sql.VarChar(15), value: nroOperacion },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.cargaDespacho, filaCargaDespacho, fila);
    },

    async lista(nombre) {
      const proc = LISTAS[nombre];
      const { rows } = await execProc(db, proc, {});
      return rows.map((value) => {
        const f = parseRow(proc, filaLista, value);
        return opcion(f.Valor, f.Texto);
      });
    },

    async observacionesCorreo() {
      const { rows } = await execProc(db, PROC.observacionesCorreo, {});
      return rows.map((value) => {
        const f = parseRow(PROC.observacionesCorreo, filaObservacionCorreo, value);
        return opcion(f.ObservacionCorreoID, f.Observacion);
      });
    },

    async marcas() {
      const { rows } = await execProc(db, PROC.marcas, {});
      return rows.map((value) => {
        const f = parseRow(PROC.marcas, filaMarca, value);
        return opcion(f.MarcaID, f.Marca);
      });
    },

    async modelos(marcaId) {
      const { rows } = await execProc(db, PROC.modelos, {
        MarcaID: { type: ID, value: marcaId },
      });
      return rows.map((value) => {
        const f = parseRow(PROC.modelos, filaModelo, value);
        return opcion(f.ModeloID, f.Modelo);
      });
    },

    async cit(codigo) {
      const { rows } = await execProc<unknown>(db, PROC.cit, {
        CodigoCIT: { type: sql.VarChar(50), value: codigo },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.cit, filaCit, fila);
    },

    async direccion(rut) {
      const { rows } = await execProc<unknown>(db, PROC.direccion, {
        Rut: { type: sql.VarChar(15), value: rut },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.direccion, filaDireccion, fila);
    },

    async persona(rut) {
      const { rows } = await execProc<unknown>(db, PROC.persona, {
        RUT: { type: sql.VarChar(15), value: rut },
      });
      const fila = rows[0];
      if (fila === undefined) return null;
      const p = parseRow(PROC.persona, filaPersona, fila);
      const nombres = Array.isArray(p.NombreRazonSocial) ? p.NombreRazonSocial : [null];
      return {
        chkRut: p.chkRUT === true,
        chkCi: p.chkCI === true,
        chkEc: p.chkEC === true,
        rutRepresentanteLegal: p.RutRepresentanteLegal,
        nombreRepresentanteLegal: nombres[nombres.length - 1] ?? null,
      };
    },
  };
}
