import { AppError, NotFoundError } from '../../shared/errors.js';
import {
  enlacesCliente,
  pdfDePlaca,
  pdfUnico,
  type ContextoCliente,
} from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import type { AlzamientoRepository } from '../alzamiento/alzamiento.repository.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import {
  idsObservaciones,
  textoMonto,
  textoNumero,
  vacioANulo,
} from '../formulario-producto/comun.schemas.js';
import type {
  CargaDespachoRow,
  PrimeraInscripcionRepository,
} from '../primera-inscripcion/primera-inscripcion.repository.js';
import type {
  DatosCliente,
  ReingresoMeraTenenciaRepository,
} from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import {
  ESTADO_ALZAMIENTO_AUTOMATICO,
  NOTARIO_INICIAL,
  NOTARIO_INICIAL_BANCO,
  OFICINA_ENTREGA_ALZAMIENTO_INICIAL,
  VALOR_ALZAMIENTO,
  VALOR_NOTARIA_INICIAL,
  VALOR_NOTARIA_INICIAL_BANCO,
  VALOR_TRAMITA_INICIAL,
  VALOR_TRANSFERENCIA_INICIAL,
  VALOR_TRANSFERENCIA_INICIAL_BANCO,
  cavNuevo,
  origenDelCliente,
  tramitaNuevoBanco,
  type TipoTransferencia,
} from './transferencia.config.js';
import type {
  GuardarTransferencia,
  TransferenciaRepository,
  TransferenciaRow,
} from './transferencia.repository.js';
import type { DatosTransferencia } from './transferencia.schemas.js';

type Formulario = {
  [K in keyof DatosTransferencia]: DatosTransferencia[K] extends number | null
    ? K extends `${string}Id` | 'anoFiltro'
      ? DatosTransferencia[K]
      : string
    : DatosTransferencia[K];
};

/** The form as the screen edits it: numbers and amounts as text ("0,3"), dates dd/mm/aaaa. */
export interface Transferencia extends Formulario {
  /** null = not saved yet (a new one, or data taken from the Primera Inscripción). */
  id: number | null;
  /** "TRANSFERENCIA A BANCO" (the adquirente is the client) or "A CLIENTE". */
  aBanco: boolean;
  // Shown only.
  estadoAlzamiento: string;
  fechaEntrega: string;
  pdf: string;
}

export interface BusquedaTransferencia {
  transferencia: Transferencia | null;
  /** No Transferencia: the data come from the Primera Inscripción of the plate, as the ASP. */
  desdePrimeraInscripcion: boolean;
  productos: string[];
}

const tx = (v: string | null | undefined) => v ?? '';
const si = (v: boolean | null) => v === true;
const id = (n: number | null) => (n !== null && n > 0 ? n : null);
/** The first non-empty value ("chkEmpty" of the ASP). */
const o = (v: string | null | undefined, alternativa: string | null | undefined) =>
  v !== null && v !== undefined && v !== '' ? v : tx(alternativa);
const mismoRut = (a: string | null, b: string | null | undefined) =>
  Boolean(a) && Boolean(b) && (a ?? '').toUpperCase() === (b ?? '').toUpperCase();

/** Propietario Actual as frmTransferencia.asp shows it. */
function propietarioActual(f: TransferenciaRow, c: DatosCliente | null, aBanco: boolean) {
  if (aBanco) {
    // The ASP shows the address of the client for a transfer to the bank.
    return {
      rutPropietarioActual: o(f.RutPropietarioActual, c?.rut),
      razonSocialPropietarioActual: o(f.NombreRazonSocialPropietarioActual, c?.nombre),
      direccionPropietarioActual: tx(c?.direccion),
      nroDireccionPropietarioActual: tx(c?.numero),
      complementoPropietarioActual: tx(c?.complemento),
      comunaPropietarioActual: tx(c?.comuna),
      ciudadPropietarioActual: tx(c?.ciudad),
    };
  }
  return {
    rutPropietarioActual: tx(f.RutPropietarioActual),
    razonSocialPropietarioActual: tx(f.NombreRazonSocialPropietarioActual),
    direccionPropietarioActual: o(f.DireccionPropietarioActual, c?.direccion),
    nroDireccionPropietarioActual: o(f.NumeroDireccionPropietarioActual, c?.numero),
    complementoPropietarioActual: o(f.ComplementoDireccionPropietarioActual, c?.complemento),
    comunaPropietarioActual: o(f.ComunaPropietarioActual, c?.comuna),
    ciudadPropietarioActual: o(f.CiudadPropietarioActual, c?.ciudad),
  };
}

/**
 * Adquirente as the ASP shows it: in a transfer to a client without Cesión de derechos, the
 * Razón Social del Cliente replaces its name and an empty address takes the address of the client.
 */
function adquirente(f: TransferenciaRow, aBanco: boolean) {
  const a = {
    rutAdquirente: tx(f.RutAdquirente),
    razonSocialAdquirente: tx(f.NombreRazonSocialAdquirente),
    direccionAdquirente: tx(f.DireccionAdquirente),
    nroDireccionAdquirente: tx(f.NumeroDireccionAdquirente),
    complementoAdquirente: tx(f.ComplementoDireccionAdquirente),
    comunaAdquirente: tx(f.ComunaAdquirente),
    ciudadAdquirente: tx(f.CiudadAdquirente),
  };
  if (si(f.CesionDerechos) || aBanco) return a;
  const conCliente = {
    direccionAdquirente: tx(f.DomicilioCliente),
    nroDireccionAdquirente: tx(f.NumDomicilioCliente),
    complementoAdquirente: tx(f.ComplementoCliente),
    comunaAdquirente: tx(f.ComunaCliente),
  };
  if (a.rutAdquirente === '') {
    return { ...a, ...conCliente, razonSocialAdquirente: tx(f.RazonSocialCliente) };
  }
  return {
    ...a,
    ...(a.direccionAdquirente === '' ? conCliente : {}),
    razonSocialAdquirente: o(f.RazonSocialCliente, a.razonSocialAdquirente),
  };
}

/**
 * Both parties as frmTransferenciaBanco.asp shows them: each empty field of the Propietario Actual
 * takes the one of the client; the Adquirente is what is stored.
 */
const partesBanco = (f: TransferenciaRow, c: DatosCliente | null) => ({
  rutPropietarioActual: o(f.RutPropietarioActual, c?.rut),
  razonSocialPropietarioActual: o(f.NombreRazonSocialPropietarioActual, c?.nombre),
  direccionPropietarioActual: o(f.DireccionPropietarioActual, c?.direccion),
  nroDireccionPropietarioActual: o(f.NumeroDireccionPropietarioActual, c?.numero),
  complementoPropietarioActual: o(f.ComplementoDireccionPropietarioActual, c?.complemento),
  comunaPropietarioActual: o(f.ComunaPropietarioActual, c?.comuna),
  ciudadPropietarioActual: o(f.CiudadPropietarioActual, c?.ciudad),
  ...adquirente(f, true),
});

function aTransferencia(
  tipo: TipoTransferencia['codigo'],
  clienteId: number,
  f: TransferenciaRow,
  c: DatosCliente | null,
): Transferencia {
  const aBanco = tipo === 'B' || mismoRut(f.RutAdquirente, c?.rut);
  const guardada = !f.DesdePrimeraInscripcion;
  const partes =
    tipo === 'B'
      ? partesBanco(f, c)
      : { ...propietarioActual(f, c, aBanco), ...adquirente(f, aBanco) };
  return {
    id: guardada ? f.MaestroID : null,
    aBanco,
    anoFiltro: f.AnoFiltro ?? -1,
    ppu: tx(f.PPU).trim(),
    ppuDv: tx(f.PPUDV),
    nroOperacion: tx(f.NroOperacion),
    nroFactura: textoNumero(f.NroFactura),
    codigoCliente: tx(f.CodigoCliente),
    material: tx(f.Material),
    fechaRecepcionBanco: tx(f.FechaRecepcionBanco),
    fechaPadron: tx(f.FechaPadron),
    rutCliente: tx(f.RutCliente),
    origen: tipo === 'B' ? tx(f.Origen) : origenDelCliente(clienteId, tx(f.Origen)),
    vencimientoContrato: tx(f.VctoCtoL),
    inscripcionOriginal: si(f.TieneInscripcionOriginal),
    razonSocialCliente: tx(f.RazonSocialCliente),
    comentario: tx(f.Comentario),
    domicilioCliente: tx(f.DomicilioCliente),
    numDomicilioCliente: tx(f.NumDomicilioCliente),
    complementoCliente: tx(f.ComplementoCliente),
    comunaCliente: tx(f.ComunaCliente),
    ciudadCliente: tx(f.CiudadCliente),
    claveCorreo: tx(f.ClaveCorreo),
    contactoCliente: tx(f.ContactoTransferencia),
    correlativo: textoNumero(f.CorrelativoEntrega),
    telefonoContactoCliente: tx(f.TelefonoContactoTransferencia),
    folio: textoNumero(f.Folio),
    emailContactoCliente: tx(f.EMailContactoTransferencia),
    observacionesLimbo: idsObservaciones(f.ObservacionesLimbo),
    estadoId: id(f.EstadoRNVMID),
    nroSolicitudRnvm: textoNumero(f.NroSolicitudRNVM),
    entregaListado: si(f.TieneListadoTR),
    // As the ASP, data taken from the Primera Inscripción leave these three empty.
    fechaSolicitud: guardada ? tx(f.FechaSolicitudRNVM) : '',
    oficina: guardada ? tx(f.Oficina) : '',
    precioVenta: guardada ? textoMonto(f.PrecioVenta) : '',
    chkRut: si(f.chkRut),
    // The ASP checked EC with the value of RUT; each one shows its own value.
    chkEc: si(f.chkEC),
    fechaIngresoRnvm: tx(f.FechaIngresoRNVM),
    nroValija: textoNumero(f.NroValija),
    entregaValija: si(f.EntregaValija),
    fechaEntregaValija: tx(f.FechaEntregaValija),
    ejecutivo: tx(f.Ejecutivo),
    sucursal: tx(f.Sucursal),
    oficinaSolicitudMt: tx(f.OficinaSolicitudMT),
    nroSolicitudMt: textoNumero(f.NroSolicitudMT),
    fechaSolicitudMt: tx(f.FechaSolicitudMT),
    entOficinaSolicitudMt: tx(f.OficinaEntSolicitudMT),
    entNroSolicitudMt: textoNumero(f.NroEntSolicitudMT),
    entFechaSolicitudMt: tx(f.FechaEntSolicitudMT),
    valorTramita: textoMonto(f.ValorTramita),
    valorNotaria: textoMonto(f.ValorNotaria),
    valorTransferencia: textoMonto(f.ValorTransferencia),
    valorCav: textoMonto(f.ValorCAV),
    valorDespachoCorreo: textoMonto(f.ValorDespachoCorreo),
    alzamiento: f.ValorAlzamientoTransferencia === VALOR_ALZAMIENTO,
    chkF88: si(f.F88),
    valorF88: textoMonto(f.ValorF88),
    solicitudTransferencia: si(f.SolicitudTransferencia),
    solicitudAlzamiento: si(f.SolicitudAlzamiento),
    facturaTransferencia: si(f.FacturaTransferencia),
    certificadoAnotaciones: si(f.CertificadoAnotacionesVigentes),
    pagoF23Tgr: si(f.PagoF23TGR),
    boletaNotaria: si(f.BoletaNotaria),
    // Decision of the user: the stored value (the ASP read another column and showed it checked).
    fotocopiaRutBanco: si(f.FotoCopiaRutBanco),
    certificadoCombustibles: si(f.chkCertificadoCombustibles),
    certificadoLeasing: si(f.chkCertificadoLeasing),
    cesionDerechos: si(f.CesionDerechos),
    detalleValores: si(f.chkDetalleValores),
    padron: si(f.chkPadron),
    compraVenta: si(f.chkCompraVenta),
    ordenJudicial: si(f.chkOrdenJudicial),
    tipoVehiculoId: id(f.TipoVehiculoID),
    marcaId: id(f.MarcaID),
    modeloId: id(f.ModeloID),
    color: tx(f.Color),
    anoFabricacion: textoNumero(f.AnoFabricacion),
    nroMotor: tx(f.NroMotor),
    nroChasis: tx(f.NroChasis),
    nroSerieVin: tx(f.NroSerieVin),
    tipoDocumentoId: id(f.TipoDocumentoID),
    nroDocumento: textoNumero(f.NroDocumento),
    lugarDocumento: tx(f.LugarDocumento),
    fechaDocumento: tx(f.FechaDocumento),
    emisorDocumento: tx(f.EmisorDocumento),
    rutEmisor: tx(f.RutEmisorDocumento),
    impuestoTgr: textoMonto(f.ImpuestoTGR),
    avaluoFiscal: textoMonto(f.AvaluoFiscal),
    avisoCav: si(f.IndicarAlerta),
    derechoMunicipal: textoMonto(f.DerechoMunicipal),
    notarioId: id(f.NotarioID),
    limitaciones: si(f.Limitaciones),
    zonaFranca: si(f.ZonaFranca),
    meraTenencia: f.MeraTenencia ?? true,
    rechazoPrimera: si(f.RechazoPrimera),
    multas: si(f.Multas),
    propietarioActual: o(f.PreTransRUTProActual, partes.rutPropietarioActual),
    ...partes,
    // The ASP left them empty in some cases and saving erased them; they show what is stored.
    contacto: tx(f.Contacto),
    telefonoContacto: tx(f.TelefonoContacto),
    emailContacto: tx(f.EmailContacto),
    solicitaDespacho: si(f.SolicitaDespacho),
    imprimirParaDespacho: si(f.ImprimirParaDespachoCorreo),
    codigoDespachoCorreo: tx(f.CodigoDespachoCorreo),
    estadoEntrega: si(f.EstadoEntrega),
    observacionCorreoId: id(f.ObservacionCorreoID),
    estadoAlzamiento: tx(f.EstadoAlzamiento),
    fechaEntrega: tx(f.FechaEntrega),
    // As the ASP: the PDF is named after the plate.
    pdf: f.PPU ? `${f.PPU.trim()}.pdf` : '',
  };
}

/** With an empty Contacto, the bank load of the operation replaces the client data, as the ASP. */
function conCarga(t: Transferencia, carga: CargaDespachoRow | null): Transferencia {
  if (!carga || t.contacto !== '') return t;
  return {
    ...t,
    rutCliente: tx(carga.RutCliente),
    razonSocialCliente: tx(carga.NombreRazonSocialCliente),
    domicilioCliente: tx(carga.Direccion),
    comunaCliente: tx(carga.Comuna),
    ciudadCliente: tx(carga.Ciudad),
    contacto: tx(carga.Contacto),
    telefonoContacto: tx(carga.TelefonoContacto),
    emailContacto: tx(carga.EmailContacto),
  };
}

/** A new form with the values frmTransferencia.asp proposes for the client. */
function nueva(clienteId: number, c: DatosCliente | null): Transferencia {
  return {
    id: null,
    aBanco: false,
    anoFiltro: new Date().getFullYear(),
    ppu: '',
    ppuDv: '',
    nroOperacion: '',
    nroFactura: '',
    codigoCliente: '',
    material: '',
    fechaRecepcionBanco: '',
    fechaPadron: '',
    rutCliente: '',
    origen: origenDelCliente(clienteId, ''),
    vencimientoContrato: '',
    inscripcionOriginal: false,
    razonSocialCliente: '',
    comentario: '',
    domicilioCliente: '',
    numDomicilioCliente: '',
    complementoCliente: '',
    comunaCliente: '',
    ciudadCliente: '',
    claveCorreo: '',
    contactoCliente: '',
    correlativo: '',
    telefonoContactoCliente: '',
    folio: '',
    emailContactoCliente: '',
    observacionesLimbo: [],
    estadoId: null,
    nroSolicitudRnvm: '',
    entregaListado: false,
    fechaSolicitud: '',
    chkRut: false,
    chkEc: false,
    oficina: '',
    fechaIngresoRnvm: '',
    nroValija: '',
    entregaValija: false,
    fechaEntregaValija: '',
    ejecutivo: '',
    sucursal: '',
    oficinaSolicitudMt: '',
    nroSolicitudMt: '',
    fechaSolicitudMt: '',
    entOficinaSolicitudMt: OFICINA_ENTREGA_ALZAMIENTO_INICIAL,
    entNroSolicitudMt: '',
    entFechaSolicitudMt: '',
    valorTramita: VALOR_TRAMITA_INICIAL,
    valorNotaria: VALOR_NOTARIA_INICIAL,
    valorTransferencia: VALOR_TRANSFERENCIA_INICIAL,
    valorCav: cavNuevo(clienteId),
    valorDespachoCorreo: '',
    alzamiento: true,
    chkF88: false,
    valorF88: '',
    solicitudTransferencia: true,
    solicitudAlzamiento: true,
    facturaTransferencia: true,
    certificadoAnotaciones: true,
    pagoF23Tgr: true,
    boletaNotaria: true,
    fotocopiaRutBanco: true,
    certificadoCombustibles: true,
    certificadoLeasing: true,
    cesionDerechos: false,
    detalleValores: true,
    padron: false,
    compraVenta: false,
    ordenJudicial: false,
    tipoVehiculoId: null,
    marcaId: null,
    modeloId: null,
    color: '',
    anoFabricacion: '',
    nroMotor: '',
    nroChasis: '',
    nroSerieVin: '',
    tipoDocumentoId: null,
    nroDocumento: '',
    lugarDocumento: '',
    fechaDocumento: '',
    emisorDocumento: '',
    rutEmisor: '',
    precioVenta: '',
    impuestoTgr: '',
    avaluoFiscal: '',
    avisoCav: false,
    derechoMunicipal: '',
    notarioId: NOTARIO_INICIAL,
    limitaciones: false,
    zonaFranca: false,
    meraTenencia: true,
    rechazoPrimera: false,
    multas: false,
    propietarioActual: c?.rut ?? '',
    rutPropietarioActual: '',
    razonSocialPropietarioActual: '',
    direccionPropietarioActual: '',
    nroDireccionPropietarioActual: '',
    complementoPropietarioActual: '',
    comunaPropietarioActual: '',
    ciudadPropietarioActual: '',
    rutAdquirente: '',
    razonSocialAdquirente: '',
    direccionAdquirente: '',
    nroDireccionAdquirente: '',
    complementoAdquirente: '',
    comunaAdquirente: '',
    ciudadAdquirente: '',
    contacto: '',
    telefonoContacto: '',
    emailContacto: '',
    solicitaDespacho: false,
    imprimirParaDespacho: false,
    codigoDespachoCorreo: '',
    estadoEntrega: false,
    observacionCorreoId: null,
    estadoAlzamiento: '',
    fechaEntrega: '',
    pdf: '',
  };
}

/** A new form with the values frmTransferenciaBanco.asp proposes: the client is the buyer. */
function nuevaBanco(clienteId: number, c: DatosCliente | null): Transferencia {
  return {
    ...nueva(clienteId, c),
    aBanco: true,
    origen: '',
    notarioId: NOTARIO_INICIAL_BANCO,
    valorTramita: tramitaNuevoBanco(clienteId),
    valorNotaria: VALOR_NOTARIA_INICIAL_BANCO,
    valorTransferencia: VALOR_TRANSFERENCIA_INICIAL_BANCO,
    // Boxes that form did not have.
    fotocopiaRutBanco: false,
    certificadoCombustibles: false,
    certificadoLeasing: false,
    detalleValores: false,
    emisorDocumento: tx(c?.nombre),
    rutEmisor: tx(c?.rut),
    rutAdquirente: tx(c?.rut),
    razonSocialAdquirente: tx(c?.nombre),
    direccionAdquirente: tx(c?.direccion),
    nroDireccionAdquirente: tx(c?.numero),
    complementoAdquirente: tx(c?.complemento),
    comunaAdquirente: tx(c?.comuna),
    ciudadAdquirente: tx(c?.ciudad),
  };
}

export function createTransferenciaService(
  repository: TransferenciaRepository,
  primeraInscripcion: PrimeraInscripcionRepository,
  reingresoMt: ReingresoMeraTenenciaRepository,
  alzamiento: AlzamientoRepository,
  comun: ComunRepository,
  archivos: ArchivosService,
  tipo: TipoTransferencia,
) {
  const esBanco = tipo.codigo === 'B';

  /** The Transferencia of the client with that plate (not the data of its Primera Inscripción). */
  const guardada = async (clienteId: number, ppu: string) => {
    const fila = await repository.datos(clienteId, ppu, tipo.codigo);
    return fila && !fila.DesdePrimeraInscripcion ? fila : null;
  };

  const existente = async (clienteId: number, ppu: string) => {
    const fila = await guardada(clienteId, ppu);
    if (!fila) throw new NotFoundError(`No existe una ${tipo.nombre} con esa patente`);
    return fila;
  };

  const ppuOcupada = (ppu: string, nombre = tipo.nombre) =>
    new AppError(`La patente ${ppu} ya tiene una ${nombre}`, 409, 'PPU_EXISTE', [
      { path: 'ppu', message: 'PPU ya Existe' },
    ]);

  const ficha = async (clienteId: number, f: TransferenciaRow): Promise<Transferencia> => {
    const [cliente, carga] = await Promise.all([
      reingresoMt.cliente(clienteId),
      !f.Contacto && f.NroOperacion
        ? primeraInscripcion.cargaDespacho(f.NroOperacion)
        : Promise.resolve(null),
    ]);
    return conCarga(aTransferencia(tipo.codigo, clienteId, f, cliente), carga);
  };

  /**
   * The data to store. As the ASP, an empty Propietario Actual (Complemento only in a Transferencia
   * a Banco) is saved with the data of the client. Fields the screen does not have keep the stored value.
   */
  const aGuardar = (
    clienteId: number,
    maestroId: number,
    d: DatosTransferencia,
    a: TransferenciaRow | null,
    c: DatosCliente | null,
  ): GuardarTransferencia => ({
    id: maestroId,
    tipo: tipo.codigo,
    clienteId,
    ppu: d.ppu,
    nroOperacion: vacioANulo(d.nroOperacion),
    nroSolicitudRnvm: d.nroSolicitudRnvm,
    fechaIngresoRnvm: vacioANulo(d.fechaIngresoRnvm),
    // "-- Seleccione --" goes as -1, as the ASP.
    estadoId: d.estadoId ?? -1,
    nroFactura: d.nroFactura,
    fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
    inscripcionOriginal: d.inscripcionOriginal,
    estaEntregado: a?.EstaEntregado ?? false,
    tipoVehiculoId: d.tipoVehiculoId ?? -1,
    marcaId: d.marcaId ?? -1,
    modeloId: d.modeloId,
    anoFabricacion: d.anoFabricacion,
    color: d.color,
    nroMotor: vacioANulo(d.nroMotor),
    nroChasis: vacioANulo(d.nroChasis),
    tipoDocumentoId: d.tipoDocumentoId ?? -1,
    nroDocumento: d.nroDocumento,
    lugarDocumento: vacioANulo(d.lugarDocumento),
    fechaDocumento: vacioANulo(d.fechaDocumento),
    emisorDocumento: vacioANulo(d.emisorDocumento),
    rutEmisor: vacioANulo(d.rutEmisor),
    precioVenta: d.precioVenta,
    derechoMunicipal: d.derechoMunicipal,
    notarioId: d.notarioId ?? -1,
    rutPropietarioActual: vacioANulo(o(d.rutPropietarioActual, c?.rut)),
    razonSocialPropietarioActual: vacioANulo(o(d.razonSocialPropietarioActual, c?.nombre)),
    rutAdquirente: vacioANulo(d.rutAdquirente),
    razonSocialAdquirente: vacioANulo(d.razonSocialAdquirente),
    direccionAdquirente: vacioANulo(d.direccionAdquirente),
    nroDireccionAdquirente: vacioANulo(d.nroDireccionAdquirente),
    complementoAdquirente: vacioANulo(d.complementoAdquirente),
    claveCorreo: vacioANulo(d.claveCorreo),
    // As the ASP: the PDF is always named after the plate.
    pdf: `${d.ppu}.pdf`,
    direccionPropietarioActual: vacioANulo(o(d.direccionPropietarioActual, c?.direccion)),
    nroDireccionPropietarioActual: vacioANulo(o(d.nroDireccionPropietarioActual, c?.numero)),
    complementoPropietarioActual: vacioANulo(
      esBanco ? o(d.complementoPropietarioActual, c?.complemento) : d.complementoPropietarioActual,
    ),
    comunaPropietarioActual: vacioANulo(o(d.comunaPropietarioActual, c?.comuna)),
    ciudadPropietarioActual: vacioANulo(o(d.ciudadPropietarioActual, c?.ciudad)),
    comunaAdquirente: vacioANulo(d.comunaAdquirente),
    ciudadAdquirente: vacioANulo(d.ciudadAdquirente),
    entregaListado: d.entregaListado,
    avaluoFiscal: d.avaluoFiscal,
    material: vacioANulo(d.material),
    avisoCav: d.avisoCav,
    comentario: vacioANulo(d.comentario),
    correlativo: d.correlativo,
    reenviarLimbo: a?.ReenviarLimbo ?? null,
    oficina: vacioANulo(d.oficina),
    observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
    folio: d.folio,
    fechaSolicitud: vacioANulo(d.fechaSolicitud),
    limitaciones: d.limitaciones,
    zonaFranca: d.zonaFranca,
    meraTenencia: d.meraTenencia,
    propietarioActual: vacioANulo(o(d.propietarioActual, c?.rut)),
    origen: vacioANulo(d.origen),
    rechazoPrimera: d.rechazoPrimera,
    valorNotaria: d.valorNotaria,
    valorTramita: d.valorTramita,
    valorTransferencia: d.valorTransferencia,
    valorCav: d.valorCav,
    valorAlzamiento: d.alzamiento ? VALOR_ALZAMIENTO : 0,
    valorDespachoCorreo: d.valorDespachoCorreo ?? 0,
    ppuDv: vacioANulo(d.ppuDv),
    codigoCliente: vacioANulo(d.codigoCliente),
    impuestoTgr: d.impuestoTgr,
    oficinaSolicitudMt: vacioANulo(d.oficinaSolicitudMt),
    nroSolicitudMt: d.nroSolicitudMt,
    fechaSolicitudMt: vacioANulo(d.fechaSolicitudMt),
    nroSerieVin: vacioANulo(d.nroSerieVin),
    codigoDespachoCorreo: vacioANulo(d.codigoDespachoCorreo),
    estadoEntrega: d.estadoEntrega,
    observacionCorreoId: d.observacionCorreoId ?? -1,
    imprimirParaDespacho: d.imprimirParaDespacho,
    contacto: vacioANulo(d.contacto),
    telefonoContacto: vacioANulo(d.telefonoContacto),
    solicitudTransferencia: d.solicitudTransferencia,
    solicitudAlzamiento: d.solicitudAlzamiento,
    facturaTransferencia: d.facturaTransferencia,
    certificadoAnotaciones: d.certificadoAnotaciones,
    pagoF23Tgr: d.pagoF23Tgr,
    boletaNotaria: d.boletaNotaria,
    cesionDerechos: d.cesionDerechos,
    entOficinaSolicitudMt: vacioANulo(d.entOficinaSolicitudMt),
    entNroSolicitudMt: d.entNroSolicitudMt,
    entFechaSolicitudMt: vacioANulo(d.entFechaSolicitudMt),
    emailContacto: vacioANulo(d.emailContacto),
    solicitaDespacho: d.solicitaDespacho,
    rutCliente: d.rutCliente,
    razonSocialCliente: d.razonSocialCliente,
    vencimientoContrato: d.vencimientoContrato,
    domicilioCliente: d.domicilioCliente,
    numDomicilioCliente: d.numDomicilioCliente,
    complementoCliente: d.complementoCliente,
    comunaCliente: d.comunaCliente,
    ciudadCliente: d.ciudadCliente,
    contactoCliente: d.contactoCliente,
    telefonoContactoCliente: d.telefonoContactoCliente,
    emailContactoCliente: d.emailContactoCliente,
    fotocopiaRutBanco: d.fotocopiaRutBanco,
    certificadoCombustibles: d.certificadoCombustibles,
    certificadoLeasing: d.certificadoLeasing,
    detalleValores: d.detalleValores,
    padron: d.padron,
    compraVenta: d.compraVenta,
    ordenJudicial: d.ordenJudicial,
    chkRut: d.chkRut,
    chkEc: d.chkEc,
    chkF88: d.chkF88,
    valorF88: d.valorF88,
    fechaPadron: vacioANulo(d.fechaPadron),
    anoFiltro: d.anoFiltro,
    multas: d.multas,
    sucursal: vacioANulo(d.sucursal),
    ejecutivo: vacioANulo(d.ejecutivo),
    nroValija: d.nroValija,
    entregaValija: d.entregaValija,
    fechaEntregaValija: vacioANulo(d.fechaEntregaValija),
  });

  /**
   * As the ASP (decision of the user): with the Alzamiento box checked and no Alzamiento of the
   * client for the plate, one is created in estado 6 with the data of the Transferencia.
   */
  const crearAlzamiento = async (clienteId: number, d: DatosTransferencia) => {
    if (!d.alzamiento || (await repository.existeAlzamiento(clienteId, d.ppu))) return;
    await alzamiento.guardar({
      id: -1,
      clienteId,
      ppu: d.ppu,
      nroOperacion: vacioANulo(d.nroOperacion),
      material: vacioANulo(d.material),
      nroSolicitudRnvm: d.nroSolicitudRnvm,
      fechaSolicitudRnvm: vacioANulo(d.fechaSolicitud),
      oficina: vacioANulo(d.oficina),
      estadoId: ESTADO_ALZAMIENTO_AUTOMATICO,
      observacionEntregaId: -1,
      comentario: null,
      pdf: null,
      entregaAlzamiento: false,
      inscripcionOriginal: false,
      anotacionMeraTenencia: false,
      anotacionProhibiciones: false,
      declaracionJurada: false,
      mandatoSeguro: false,
      copiaContratoLeasing: false,
      fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
      fechaIngresoRnvm: vacioANulo(d.fechaIngresoRnvm),
      observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
      folio: d.folio,
      escrituraAlzamiento: false,
      factura: false,
      actaEntregaVoluntaria: false,
      ordenJudicial: false,
      valorNotaria: -1,
      valorTramita: -1,
      valorAnotacion: -1,
      ppuDv: null,
      oficinaSolicitudMt: vacioANulo(d.oficinaSolicitudMt),
      nroSolicitudMt: d.nroSolicitudMt,
      fechaSolicitudMt: vacioANulo(d.fechaSolicitudMt),
      chkRut: d.chkRut,
      chkEc: d.chkEc,
      anoFiltro: d.anoFiltro,
    });
  };

  const guardar = async (
    clienteId: number,
    d: DatosTransferencia,
    anterior: TransferenciaRow | null,
  ): Promise<Transferencia> => {
    const cliente = await reingresoMt.cliente(clienteId);
    const status = await repository.guardar(
      aGuardar(clienteId, anterior?.MaestroID ?? -1, d, anterior, cliente),
    );
    // -100: the procedure found a Transferencia of the plate (and updated it).
    if (status <= 0 && status !== -100) {
      throw new Error(`spInsertTransferenciaBanco returned Status ${String(status)}`);
    }
    await crearAlzamiento(clienteId, d);
    const leida = await guardada(clienteId, d.ppu);
    if (!leida) throw new Error('spInsertTransferenciaBanco did not leave it readable');
    return ficha(clienteId, leida);
  };

  return {
    async nueva(clienteId: number): Promise<Transferencia> {
      const cliente = await reingresoMt.cliente(clienteId);
      return esBanco ? nuevaBanco(clienteId, cliente) : nueva(clienteId, cliente);
    },

    /** The Transferencia of the plate or the data of its Primera Inscripción, and its products. */
    async buscar(clienteId: number, ppu: string): Promise<BusquedaTransferencia> {
      const [fila, productos] = await Promise.all([
        repository.datos(clienteId, ppu, tipo.codigo),
        comun.productosPpu(ppu),
      ]);
      return {
        transferencia: fila ? await ficha(clienteId, fila) : null,
        desdePrimeraInscripcion: fila?.DesdePrimeraInscripcion ?? false,
        productos,
      };
    },

    /**
     * New Transferencia; 409 if the client already has one with that plate ("PPU ya Existe"). A new
     * "B" is also refused when the client has a "T" of the plate: spInsertTransferenciaBanco would
     * overwrite that "T" and turn it into a "B".
     */
    async crear(clienteId: number, d: DatosTransferencia): Promise<Transferencia> {
      if (await guardada(clienteId, d.ppu)) throw ppuOcupada(d.ppu);
      if (esBanco) {
        const otra = await repository.datos(clienteId, d.ppu, 'T');
        if (otra && !otra.DesdePrimeraInscripcion) throw ppuOcupada(d.ppu, 'Transferencia');
      }
      return guardar(clienteId, d, null);
    },

    async modificar(clienteId: number, ppu: string, d: DatosTransferencia) {
      const anterior = await existente(clienteId, ppu);
      if (d.ppu !== ppu && (await guardada(clienteId, d.ppu))) throw ppuOcupada(d.ppu);
      return guardar(clienteId, d, anterior);
    },

    /**
     * The PDFs, as frmTransferencia.asp looks them up: "T<ppu>.pdf" (else "<ppu>.pdf") and the
     * delivery one, "<Código Despacho Correo>.pdf".
     */
    async archivos(contexto: ContextoCliente, ppu: string) {
      const { PPU, CodigoDespachoCorreo } = await existente(contexto.clienteId, ppu);
      return enlacesCliente(archivos, contexto, {
        pdf: pdfDePlaca('T', PPU ?? ppu),
        pdfEntrega: pdfUnico(CodigoDespachoCorreo),
      });
    },

    async eliminar(clienteId: number, ppu: string): Promise<number> {
      const { MaestroID } = await existente(clienteId, ppu);
      await comun.eliminar(clienteId, MaestroID);
      return MaestroID;
    },

    async modelos(marcaId: number) {
      return primeraInscripcion.modelos(marcaId);
    },

    /** "?" next to a RUT: the last address of that RUT (spTraeUltimaDireccionCliente_v2). */
    async direccion(rut: string) {
      const d = await primeraInscripcion.direccion(rut);
      return d
        ? {
            razonSocial: d.RAZONSOCIAL?.trim() ?? null,
            direccion: d.DIRECCION,
            numero: d.NUMERO,
            complemento: d.COMPLEMENTO,
            comuna: d.COMUNA,
            ciudad: d.CIUDAD,
          }
        : null;
    },

    async catalogos() {
      const [
        estados,
        observacionesLimbo,
        tiposVehiculo,
        marcas,
        observacionesCorreo,
        listasMt,
        montos,
      ] = await Promise.all([
        comun.estados(),
        comun.observacionesLimbo(),
        repository.tiposVehiculo(),
        primeraInscripcion.marcas(),
        primeraInscripcion.observacionesCorreo(),
        reingresoMt.catalogos(),
        Promise.all((['T', 'N', 'L', 'C', 'D'] as const).map((t) => comun.montos(t))),
      ]);
      const [tramita, notaria, transferencia, cav, despachoCorreo] = montos;
      return {
        estados,
        observacionesLimbo,
        tiposVehiculo,
        marcas,
        observacionesCorreo,
        tiposDocumento: listasMt.tiposDocumento,
        notarios: listasMt.notarios,
        montos: { tramita, notaria, transferencia, cav, despachoCorreo },
      };
    },
  };
}

export type TransferenciaService = ReturnType<typeof createTransferenciaService>;
