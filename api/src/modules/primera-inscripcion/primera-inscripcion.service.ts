import { AppError, NotFoundError } from '../../shared/errors.js';
import {
  enlacesCliente,
  pdfDePlaca,
  pdfUnico,
  type ContextoCliente,
} from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { claveFecha, esFechaValida } from '../../shared/fecha.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import { textoMonto, textoNumero, vacioANulo } from '../formulario-producto/comun.schemas.js';
import type {
  DatosCliente,
  ReingresoMeraTenenciaRepository,
} from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import {
  DESPACHOS_GUARDADOS,
  DESPACHO_LEIDO,
  FECHA_LIMITE_F88,
  NRO_PLACAS_INICIAL,
  OFICINA_INICIAL,
  VALOR_INSCRIPCION_INICIAL,
  VALOR_SERVICIO_TAG_INICIAL,
  VALOR_TRAMITA_INICIAL,
  notariaNueva,
  origenNuevo,
} from './primera-inscripcion.config.js';
import type {
  DespachoRow,
  FiltroPrimeraInscripcion,
  GuardarPrimeraInscripcion,
  Lista,
  PrimeraInscripcionRepository,
  PrimeraInscripcionRow,
} from './primera-inscripcion.repository.js';
import { LISTAS } from './primera-inscripcion.repository.js';
import {
  BLOQUES_DESPACHO,
  type DatosDespacho,
  type DatosPrimeraInscripcion,
} from './primera-inscripcion.schemas.js';

/** A despacho block: what the screen edits plus what it only shows. */
export interface Despacho {
  origen: string;
  placas: boolean;
  tag: boolean;
  padron: boolean;
  certificados: boolean;
  soap: boolean;
  solicitaDespacho: boolean;
  imprimirEntrega: boolean;
  estadoEntrega: boolean;
  observaciones: string;
  /** Shown only (names of the PDFs, no download yet). */
  pdfEntrega: string;
  fechaRecepcion: string;
  fechaEntrega: string;
  codigoDespacho: string;
  fechaRecepcionChxp: string;
  fechaEntregaChxp: string;
  codigoDespachoChxp: string;
  pdfEntregaChxp: string;
}

type Formulario = {
  [K in keyof Omit<DatosPrimeraInscripcion, 'despachos'>]: DatosPrimeraInscripcion[K] extends
    number | null
    ? K extends `${string}Id` | 'anoFiltro'
      ? DatosPrimeraInscripcion[K]
      : string
    : DatosPrimeraInscripcion[K];
};

/** The form as the screen edits it: numbers and amounts as text ("0,3"), dates dd/mm/aaaa. */
export interface PrimeraInscripcion extends Formulario {
  /** null = not saved yet. */
  id: number | null;
  despachos: Despacho[];
  // Shown only.
  nroOperacionMt: string;
  estadoMeraTenencia: string;
  fechaIngresoTag: string;
  codigoCliente: string;
  codigoDespachoCorreo: string;
  codigoDespachoPadron: string;
  fechaEntregaPadron: string;
  fechaDigitado: string;
  pdf: string;
}

export interface Avisos {
  /** Motor or chasis already in another Primera Inscripción (the red band of the ASP). */
  duplicados: string[];
  /** "Debe generar el formulario 88". */
  f88: boolean;
}

export interface Ficha {
  primeraInscripcion: PrimeraInscripcion;
  avisos: Avisos;
}

export interface Busqueda {
  ficha: Ficha | null;
  /** More than one match: the ASP asked for the RUT of the client and showed nothing. */
  varias: boolean;
  /** Products of the plate, when the search was by PPU. */
  productos: string[];
}

const SIN_FECHA = '01/01/1900';
const fechaDespacho = (v: string | null) => {
  const f = (v ?? '').trim().slice(0, 10);
  return f === SIN_FECHA ? '' : f;
};
const tx = (v: string | null) => v ?? '';
const si = (v: boolean | null) => v === true;
const id = (n: number | null) => (n !== null && n > 0 ? n : null);

function aDespacho(f: DespachoRow | null): Despacho {
  return {
    origen: tx(f?.Origen ?? null),
    placas: si(f?.Placas ?? null),
    tag: si(f?.Tag ?? null),
    padron: si(f?.Padron ?? null),
    certificados: si(f?.Certificados ?? null),
    soap: si(f?.SOAP ?? null),
    solicitaDespacho: si(f?.SolicitaDespacho ?? null),
    imprimirEntrega: si(f?.ImprimirEntrega ?? null),
    estadoEntrega: si(f?.EstadoEntrega ?? null),
    observaciones: tx(f?.Observaciones ?? null),
    pdfEntrega: tx(f?.PDFEntrega ?? null),
    fechaRecepcion: fechaDespacho(f?.FechaRecepcionBanco ?? null),
    fechaEntrega: fechaDespacho(f?.FechaEntregaCorreo ?? null),
    codigoDespacho: tx(f?.CodigoDespachoCorreo ?? null),
    fechaRecepcionChxp: fechaDespacho(f?.FechaRecepcionCHXP ?? null),
    fechaEntregaChxp: fechaDespacho(f?.FechaEntregaChilexpress ?? null),
    codigoDespachoChxp: tx(f?.CodigoDespachoCHXP ?? null),
    pdfEntregaChxp: tx(f?.PDFEntregaCHXP ?? null),
  };
}

/** Adquirente: an empty field shows the data of the client, as the ASP. */
function adquirente(f: PrimeraInscripcionRow, c: DatosCliente | null) {
  const o = (v: string | null, alternativa: string | null | undefined) =>
    v !== null && v !== '' ? v : (alternativa ?? '');
  return {
    rut: o(f.RutAdquirente, c?.rut),
    razonSocial: o(f.NombreRazonSocialAdquirente, c?.nombre),
    domicilio: o(f.DireccionAdquirente, c?.direccion),
    numDomicilio: o(f.NumeroDireccionAdquirente, c?.numero),
    complemento: o(f.ComplementoDireccionAdquirente, c?.complemento),
    comuna: o(f.ComunaAdquirente, c?.comuna),
    ciudad: o(f.CiudadAdquirente, c?.ciudad),
  };
}

function aPrimeraInscripcion(
  f: PrimeraInscripcionRow,
  cliente: DatosCliente | null,
  despachos: Despacho[],
): PrimeraInscripcion {
  const nroPlacas = textoNumero(f.NroPlacas);
  return {
    id: f.MaestroID,
    anoFiltro: f.AnoFiltro ?? -1,
    ppu: tx(f.PPU),
    ppuDv: tx(f.PPUDV),
    nroOperacion: tx(f.NroOperacion),
    origen: tx(f.Origen),
    estadoId: id(f.EstadoRNVMID),
    nroFactura: textoNumero(f.NroFactura),
    rutCliente: tx(f.RutCliente),
    vencimientoContrato: tx(f.VencimientoContrato),
    razonSocialCliente: tx(f.RazonSocialCliente),
    rutRepresentanteLegal: tx(f.RutRepresentanteLegal),
    nombreRepresentanteLegal: tx(f.NombreRepresentanteLegal),
    domicilioCliente: tx(f.DomicilioCliente),
    numDomicilioCliente: tx(f.NumDomicilioCliente),
    complementoCliente: tx(f.ComplementoCliente),
    comunaCliente: tx(f.ComunaCliente),
    ciudadCliente: tx(f.CiudadCliente),
    contacto: tx(f.Contacto),
    telefonoContacto: tx(f.TelefonoContacto),
    emailContacto: tx(f.EMailContacto),
    nroSolicitud: textoNumero(f.NroSolicitudRNVM),
    entregaListado: f.TieneListadoPI,
    oficina: vacioANulo(f.Oficina ?? '') ?? OFICINA_INICIAL,
    fechaSolicitudRnvm: tx(f.FechaSolicitudRNVM),
    chkRut: si(f.chkRUT),
    chkEc: si(f.chkEC),
    chkCi: si(f.chkCI),
    nroValija: textoNumero(f.NroValija),
    entregaValija: si(f.EntregaValija),
    ejecutivo: tx(f.Ejecutivo),
    sucursal: tx(f.Sucursal),
    fechaRecepcionBanco: tx(f.FechaRecepcionBanco),
    fechaPadron: tx(f.FechaPadron),
    claveCorreo: tx(f.ClaveCorreo),
    observacionEntregaId: id(f.ObservacionID),
    nroPlacas: nroPlacas === '1' || nroPlacas === '2' ? nroPlacas : '',
    tieneTag: si(f.TieneTAG),
    chkPlacas: f.chkPlacas,
    fechaIngresoRnvm: tx(f.FechaIngresoRNVM),
    comentario: tx(f.Comentario),
    correlativo: textoNumero(f.CorrelativoEntrega),
    folio: textoNumero(f.Folio),
    valorInscripcion: textoMonto(f.ValorInscripcion),
    valorTramita: textoMonto(f.ValorTramita),
    valorServicioTag: textoMonto(f.ValorTAG ?? 0),
    valorNotaria: textoMonto(f.ValorNotaria),
    valorDespachoCorreo: textoMonto(f.ValorDespachoCorreo ?? 0),
    chkF88: si(f.F88),
    valorF88: textoMonto(f.ValorF88),
    fotocopiaLegalizadaCert5594: si(f.FotocopiaLegalizadaCert5594),
    fotocopiaRutBanco: si(f.FotocopiaRUTBanco),
    chk1U: si(f.chk1U),
    chk2U: si(f.chk2U),
    chk3U: si(f.chk3U),
    chk4U: si(f.chk4U),
    solicitudPrimera: si(f.chkSolicitudPrimera),
    certificadoLeasing: si(f.chkCertificadoLeasing),
    certificadoCombustibles: si(f.chkCertificadoCombustibles),
    contratoTelevia: si(f.chkContratoTelevia),
    convenioPac: si(f.chkConvenioPAC),
    dispositivoTelevia: si(f.chkDispositivoTelevia),
    contratoLeasing: si(f.chkContratoLeasing),
    padron: si(f.chkPadron),
    pendienteContrato: si(f.PendienteContrato),
    pendienteAnotacionMeratenencia: si(f.PendienteAnotacionMeratenencia),
    despachoExterno: si(f.DespachoExterno),
    informativoSeguro: si(f.InformativoSeguro),
    tipoVehiculoId: id(f.TipoVehiculoID),
    marcaId: id(f.MarcaID),
    modeloId: id(f.ModeloID),
    anoFabricacion: textoNumero(f.AnoFabricacion),
    color: tx(f.Color),
    nroPuertas: textoNumero(f.NroPuertas),
    nroAsientos: textoNumero(f.NroAsientos),
    carga: textoNumero(f.Carga),
    unidadCargaId: id(f.UnidadCargaID),
    nroMotor: tx(f.NroMotor),
    nroChasis: tx(f.NroChasis),
    nroSerie: tx(f.NroSerieVIN),
    nroVin: tx(f.NroVIN),
    combustibleId: id(f.CombustibleID),
    pesoBruto: textoNumero(f.PesoBruto),
    unidadPesoId: id(f.UnidadPesoID),
    traccion: tx(f.Traccion),
    potenciaMotor: tx(f.PotenciaMotor),
    unidadPotenciaId: id(f.UnidadPotenciaID),
    carroceriaId: id(f.CarroceriaID),
    otraCarroceria: tx(f.OtraCarroceria),
    nroEjes: tx(f.NroEjesDisponibles),
    codigoCit: tx(f.CodigoCit),
    ...adquirente(f, cliente),
    tipoDocumentoId: id(f.TipoDocumentoID),
    naturalezaAdquisicion: tx(f.NaturalezaAdquisicion),
    causa: textoNumero(f.NroDocumento),
    rutEmisor: tx(f.RutEmisorDocumento),
    razonSocialProveedor: tx(f.RazonSocialProveedor),
    netoFactura: textoMonto(f.NetoFactura),
    ivaFactura: textoMonto(f.IvaFactura),
    precioVenta: textoMonto(f.PrecioVenta),
    lugarDocumento: tx(f.LugarDocumento),
    fechaDocumento: tx(f.FechaDocumento),
    autorizante: tx(f.EmisorDocumento),
    acreedor: tx(f.Acreedor),
    imprimirParaDespacho: si(f.ImprimirParaDespachoCorreo),
    solicitaDespacho: si(f.SolicitaDespacho),
    estadoEntrega: si(f.EstadoEntrega),
    observacionCorreoId: id(f.ObservacionCorreoID),
    fechaRecepcionPadron: tx(f.FechaRecepcionPadron),
    fechaEntrega: tx(f.FechaEntregaCorreo),
    imprimirParaDespachoPadron: si(f.ImprimirParaDespachoPadron),
    solicitaDespachoPadron: si(f.SolicitaDespachoPadron),
    estadoEntregaPadron: si(f.EstadoEntregaPadron),
    observacionCorreoPadronId: id(f.ObservacionDespachoPadronID),
    fechaRecepcionPadronP: tx(f.FechaRecepcionPadronP),
    despachos,
    nroOperacionMt: tx(f.NroOperacionMT),
    estadoMeraTenencia: tx(f.EstadoMT),
    fechaIngresoTag: tx(f.FechaIngresoTAG),
    codigoCliente: tx(f.CodigoCliente),
    codigoDespachoCorreo: tx(f.CodigoDespachoCorreo),
    codigoDespachoPadron: tx(f.CodigoDespachoPadron),
    fechaEntregaPadron: tx(f.FechaEntregaPadron),
    fechaDigitado: tx(f.FechaDigitado),
    // As the ASP: the PDF is named after the plate.
    pdf: f.PPU ? `${f.PPU}.pdf` : '',
  };
}

/** A new form with the values frmPrimeraInscripcion.asp proposes for the client. */
function nueva(clienteId: number, c: DatosCliente | null): PrimeraInscripcion {
  const vacio = aDespacho(null);
  return {
    id: null,
    anoFiltro: new Date().getFullYear(),
    ppu: '',
    ppuDv: '',
    nroOperacion: '',
    origen: origenNuevo(clienteId),
    estadoId: null,
    nroFactura: '',
    rutCliente: '',
    vencimientoContrato: '',
    razonSocialCliente: '',
    rutRepresentanteLegal: '',
    nombreRepresentanteLegal: '',
    domicilioCliente: '',
    numDomicilioCliente: '',
    complementoCliente: '',
    comunaCliente: '',
    ciudadCliente: '',
    contacto: '',
    telefonoContacto: '',
    emailContacto: '',
    nroSolicitud: '',
    entregaListado: false,
    oficina: OFICINA_INICIAL,
    fechaSolicitudRnvm: '',
    chkRut: false,
    chkEc: false,
    chkCi: false,
    nroValija: '',
    entregaValija: false,
    ejecutivo: '',
    sucursal: '',
    fechaRecepcionBanco: '',
    fechaPadron: '',
    claveCorreo: '',
    observacionEntregaId: null,
    nroPlacas: NRO_PLACAS_INICIAL,
    tieneTag: false,
    chkPlacas: true,
    fechaIngresoRnvm: '',
    comentario: '',
    correlativo: '',
    folio: '',
    valorInscripcion: VALOR_INSCRIPCION_INICIAL,
    valorTramita: VALOR_TRAMITA_INICIAL,
    valorServicioTag: VALOR_SERVICIO_TAG_INICIAL,
    valorNotaria: notariaNueva(clienteId),
    valorDespachoCorreo: '',
    chkF88: false,
    valorF88: '',
    fotocopiaLegalizadaCert5594: false,
    fotocopiaRutBanco: false,
    chk1U: false,
    chk2U: false,
    chk3U: false,
    chk4U: false,
    solicitudPrimera: true,
    certificadoLeasing: true,
    certificadoCombustibles: true,
    contratoTelevia: false,
    convenioPac: false,
    dispositivoTelevia: false,
    contratoLeasing: false,
    padron: false,
    pendienteContrato: false,
    pendienteAnotacionMeratenencia: false,
    despachoExterno: false,
    informativoSeguro: false,
    tipoVehiculoId: null,
    marcaId: null,
    modeloId: null,
    anoFabricacion: '',
    color: '',
    nroPuertas: '',
    nroAsientos: '',
    carga: '',
    unidadCargaId: null,
    nroMotor: '',
    nroChasis: '',
    nroSerie: '',
    nroVin: '',
    combustibleId: null,
    pesoBruto: '',
    unidadPesoId: null,
    traccion: '',
    potenciaMotor: '',
    unidadPotenciaId: null,
    carroceriaId: null,
    otraCarroceria: '',
    nroEjes: '',
    codigoCit: '',
    // The adquirente starts as the client, as the ASP.
    rut: c?.rut ?? '',
    razonSocial: c?.nombre ?? '',
    domicilio: c?.direccion ?? '',
    numDomicilio: c?.numero ?? '',
    complemento: c?.complemento ?? '',
    comuna: c?.comuna ?? '',
    ciudad: c?.ciudad ?? '',
    tipoDocumentoId: null,
    naturalezaAdquisicion: '',
    causa: '',
    rutEmisor: '',
    razonSocialProveedor: '',
    netoFactura: '',
    ivaFactura: '',
    precioVenta: '',
    lugarDocumento: '',
    fechaDocumento: '',
    autorizante: '',
    acreedor: '',
    imprimirParaDespacho: false,
    solicitaDespacho: false,
    estadoEntrega: false,
    observacionCorreoId: null,
    fechaRecepcionPadron: '',
    fechaEntrega: '',
    imprimirParaDespachoPadron: false,
    solicitaDespachoPadron: false,
    estadoEntregaPadron: false,
    observacionCorreoPadronId: null,
    fechaRecepcionPadronP: '',
    despachos: Array.from({ length: BLOQUES_DESPACHO }, () => ({ ...vacio })),
    nroOperacionMt: '',
    estadoMeraTenencia: '',
    fechaIngresoTag: '',
    codigoCliente: '',
    codigoDespachoCorreo: '',
    codigoDespachoPadron: '',
    fechaEntregaPadron: '',
    fechaDigitado: '',
    pdf: '',
  };
}

/** "Debe generar el formulario 88": a document date after the limit, as the ASP. */
const pideF88 = (fechaDocumento: string) =>
  esFechaValida(fechaDocumento) && claveFecha(fechaDocumento) > claveFecha(FECHA_LIMITE_F88);

/** What the despacho block `i` (0-based) stores: its fields over the row it read. */
function despachoAGuardar(
  i: number,
  leido: DespachoRow | null,
  editado: DatosDespacho | undefined,
): Omit<DespachoRow, 'MaestroDocumentoID'> {
  const b = (v: boolean | null) => v ?? false;
  const t = (v: string | null) => v ?? '';
  const fecha = (v: string | null) => (v ?? '').trim().slice(0, 10);
  const base = {
    Origen: t(leido?.Origen ?? null),
    Placas: b(leido?.Placas ?? null),
    Tag: b(leido?.Tag ?? null),
    Padron: b(leido?.Padron ?? null),
    Certificados: b(leido?.Certificados ?? null),
    SOAP: b(leido?.SOAP ?? null),
    SolicitaDespacho: b(leido?.SolicitaDespacho ?? null),
    ImprimirEntrega: b(leido?.ImprimirEntrega ?? null),
    EstadoEntrega: b(leido?.EstadoEntrega ?? null),
    PDFEntrega: t(leido?.PDFEntrega ?? null),
    Observaciones: t(leido?.Observaciones ?? null),
    FechaRecepcionBanco: fecha(leido?.FechaRecepcionBanco ?? null),
    FechaEntregaCorreo: fecha(leido?.FechaEntregaCorreo ?? null),
    CodigoDespachoCorreo: t(leido?.CodigoDespachoCorreo ?? null).slice(0, 50),
    FechaRecepcionCHXP: fecha(leido?.FechaRecepcionCHXP ?? null),
    FechaEntregaChilexpress: fecha(leido?.FechaEntregaChilexpress ?? null),
    CodigoDespachoCHXP: t(leido?.CodigoDespachoCHXP ?? null).slice(0, 50),
    PDFEntregaCHXP: t(leido?.PDFEntregaCHXP ?? null),
  };
  if (!editado) return base;
  const comun = {
    ...base,
    SolicitaDespacho: editado.solicitaDespacho,
    ImprimirEntrega: editado.imprimirEntrega,
    EstadoEntrega: editado.estadoEntrega,
    Observaciones: editado.observaciones,
  };
  // Only DESPACHO 1 edits Origen and the products; blocks 2 and 3 show them read-only.
  return i === 0
    ? {
        ...comun,
        Origen: editado.origen,
        Placas: editado.placas,
        Tag: editado.tag,
        Padron: editado.padron,
        Certificados: editado.certificados,
        SOAP: editado.soap,
      }
    : comun;
}

export function createPrimeraInscripcionService(
  repository: PrimeraInscripcionRepository,
  reingresoMt: ReingresoMeraTenenciaRepository,
  comun: ComunRepository,
  archivos: ArchivosService,
) {
  const leerDespachos = (maestroId: number) =>
    Promise.all(DESPACHO_LEIDO.map((nro) => repository.despacho(maestroId, nro)));

  /**
   * Notices of the ASP when it shows a form: motor or chasis of the same marca and modelo in
   * another Primera Inscripción (spSELValidaMotor and spSELValidaChasis), and the F88.
   */
  const avisos = async (p: PrimeraInscripcion): Promise<Avisos> => {
    const duplicados: string[] = [];
    if (p.marcaId !== null && p.modeloId !== null) {
      const factura = Number(p.nroFactura || '0');
      const [motor, chasis] = await Promise.all([
        p.nroMotor
          ? repository.validaMotor(p.marcaId, p.modeloId, p.nroMotor, factura)
          : Promise.resolve([]),
        p.nroChasis
          ? repository.validaChasis(p.marcaId, p.modeloId, p.nroChasis, factura)
          : Promise.resolve([]),
      ]);
      const [m] = motor;
      if (m) {
        duplicados.push(
          `Ya existe el Nro.Motor en ${tx(m.Cliente)} en la Factura :${textoNumero(m.NroFactura)} Nro Operacion :${tx(m.NroOperacion)}`,
        );
        if (m.NroChasis === p.nroChasis) duplicados.push('Ademas el Nro. de Chasis se repite');
        if (m.nroVin === p.nroVin) duplicados.push('Ademas el Nro. de VIN se repite');
      }
      const [c] = chasis;
      if (c) {
        duplicados.push(
          `Ya existe el Nro.de Chasis en ${tx(c.Cliente)} en la Factura :${textoNumero(c.NroFactura)} Nro Operacion :${tx(c.NroOperacion)}`,
        );
      }
    }
    return { duplicados, f88: pideF88(p.fechaDocumento) };
  };

  /**
   * The form of a stored row, as the ASP shows it: the despachos it reads and, with an empty
   * Contacto, the client data of the bank load (spDatosCargaDespacho) of its operation number.
   */
  const ficha = async (clienteId: number, f: PrimeraInscripcionRow): Promise<Ficha> => {
    const [cliente, leidos, carga] = await Promise.all([
      reingresoMt.cliente(clienteId),
      leerDespachos(f.MaestroID),
      !f.Contacto && f.NroOperacion
        ? repository.cargaDespacho(f.NroOperacion)
        : Promise.resolve(null),
    ]);
    const despachos = leidos.slice(0, BLOQUES_DESPACHO).map(aDespacho);
    let p = aPrimeraInscripcion(f, cliente, despachos);
    if (carga?.NombreRazonSocialCliente?.trim()) {
      const o = (actual: string, alternativa: string | null) => actual || tx(alternativa);
      p = {
        ...p,
        razonSocialCliente: carga.NombreRazonSocialCliente,
        domicilioCliente: o(p.domicilioCliente, carga.Direccion),
        comunaCliente: o(p.comunaCliente, carga.Comuna),
        ciudadCliente: o(p.ciudadCliente, carga.Ciudad),
        contacto: o(p.contacto, carga.Contacto),
        telefonoContacto: o(p.telefonoContacto, carga.TelefonoContacto),
        emailContacto: o(p.emailContacto, carga.EmailContacto),
      };
    }
    return { primeraInscripcion: p, avisos: await avisos(p) };
  };

  const existente = async (clienteId: number, maestroId: number) => {
    const fila = await repository.porId(clienteId, maestroId);
    if (!fila) throw new NotFoundError('No existe la Primera Inscripción');
    return fila;
  };

  const ppuOcupada = (ppu: string) =>
    new AppError(`La patente ${ppu} ya tiene una Primera Inscripción`, 409, 'PPU_EXISTE', [
      { path: 'ppu', message: 'PPU ya Existe' },
    ]);

  /**
   * The data to store. Fields the screen does not have keep the stored value (a new one gets the
   * default of the ASP); Código Despacho Correo and Padrón are read-only and kept too.
   */
  const aGuardar = (
    clienteId: number,
    maestroId: number,
    d: DatosPrimeraInscripcion,
    a: PrimeraInscripcionRow | null,
  ): GuardarPrimeraInscripcion => ({
    id: maestroId,
    clienteId,
    nroSolicitud: d.nroSolicitud,
    ppu: d.ppu,
    fechaSolicitudRnvm: vacioANulo(d.fechaSolicitudRnvm),
    nroOperacion: vacioANulo(d.nroOperacion),
    nroFactura: d.nroFactura,
    fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
    observacionEntregaId: d.observacionEntregaId,
    nroPlacas: d.nroPlacas === '' ? null : Number(d.nroPlacas),
    tieneFacturaOriginal: a?.TieneFacturaOriginal ?? false,
    tieneInscripcionOriginal: a?.TieneInscripcionOriginal ?? false,
    tieneCopias: a?.TieneCopias ?? false,
    tieneNroPlaca: a?.TieneNroPlaca ?? false,
    estadoId: d.estadoId,
    fechaIngresoRnvm: vacioANulo(d.fechaIngresoRnvm),
    oficina: vacioANulo(d.oficina),
    tipoVehiculoId: d.tipoVehiculoId,
    marcaId: d.marcaId,
    modeloId: d.modeloId,
    anoFabricacion: d.anoFabricacion,
    color: vacioANulo(d.color),
    nroPuertas: d.nroPuertas,
    nroAsientos: d.nroAsientos,
    carga: d.carga,
    unidadCargaId: d.unidadCargaId,
    nroMotor: vacioANulo(d.nroMotor),
    nroChasis: vacioANulo(d.nroChasis),
    nroSerie: vacioANulo(d.nroSerie),
    nroVin: vacioANulo(d.nroVin),
    combustibleId: d.combustibleId,
    pesoBruto: d.pesoBruto,
    unidadPesoId: d.unidadPesoId,
    traccion: vacioANulo(d.traccion),
    potenciaMotor: vacioANulo(d.potenciaMotor),
    unidadPotenciaId: d.unidadPotenciaId,
    tipoTraccion: a?.TipoTraccion ?? null,
    carroceriaId: d.carroceriaId,
    otraCarroceria: vacioANulo(d.otraCarroceria),
    nroEjes: vacioANulo(d.nroEjes),
    rut: vacioANulo(d.rut),
    razonSocial: vacioANulo(d.razonSocial),
    nombres: a?.NombresAdquirente ?? null,
    domicilio: vacioANulo(d.domicilio),
    numDomicilio: vacioANulo(d.numDomicilio),
    complemento: vacioANulo(d.complemento),
    comuna: vacioANulo(d.comuna),
    ciudad: vacioANulo(d.ciudad),
    tipoDocumentoId: d.tipoDocumentoId,
    naturalezaAdquisicion: vacioANulo(d.naturalezaAdquisicion),
    causa: d.causa,
    lugarDocumento: vacioANulo(d.lugarDocumento),
    fechaDocumento: vacioANulo(d.fechaDocumento),
    autorizante: vacioANulo(d.autorizante),
    rutEmisor: vacioANulo(d.rutEmisor),
    acreedor: vacioANulo(d.acreedor),
    fechaDigitado: a?.FechaDigitado ?? null,
    // As the ASP: the PDF is always named after the plate.
    pdf: `${d.ppu}.pdf`,
    entregaListado: d.entregaListado,
    comentario: vacioANulo(d.comentario),
    correlativo: d.correlativo,
    reenviarLimbo: a?.ReenviarLimbo ?? null,
    precioVenta: d.precioVenta,
    observacionesLimbo: a?.ObservacionesLimbo ?? null,
    folio: d.folio,
    rutCliente: vacioANulo(d.rutCliente),
    razonSocialCliente: vacioANulo(d.razonSocialCliente),
    valorInscripcion: d.valorInscripcion,
    valorTramita: d.valorTramita,
    razonSocialProveedor: vacioANulo(d.razonSocialProveedor),
    domicilioCliente: vacioANulo(d.domicilioCliente),
    numDomicilioCliente: vacioANulo(d.numDomicilioCliente),
    complementoCliente: vacioANulo(d.complementoCliente),
    comunaCliente: vacioANulo(d.comunaCliente),
    ciudadCliente: vacioANulo(d.ciudadCliente),
    valorNotaria: d.valorNotaria,
    ppuDv: vacioANulo(d.ppuDv),
    vencimientoContrato: vacioANulo(d.vencimientoContrato),
    claveCorreo: vacioANulo(d.claveCorreo),
    codigoCliente: a?.CodigoCliente ?? null,
    tieneTag: d.tieneTag,
    codigoDespachoCorreo: a?.CodigoDespachoCorreo ?? null,
    estadoEntrega: d.estadoEntrega,
    observacionCorreoId: d.observacionCorreoId,
    imprimirParaDespacho: d.imprimirParaDespacho,
    contacto: vacioANulo(d.contacto),
    telefonoContacto: vacioANulo(d.telefonoContacto),
    fotocopiaLegalizada: a?.chkFotocopiaLegalizada ?? false,
    fotocopiaLegalizadaDi: a?.chkFotocopiaLegalizadaDI ?? false,
    chk1U: d.chk1U,
    chk2U: d.chk2U,
    chk3U: d.chk3U,
    chk4U: d.chk4U,
    solicitudPrimera: d.solicitudPrimera,
    certificadoLeasing: d.certificadoLeasing,
    certificadoCombustibles: d.certificadoCombustibles,
    contratoTelevia: d.contratoTelevia,
    convenioPac: d.convenioPac,
    dispositivoTelevia: d.dispositivoTelevia,
    contratoLeasing: d.contratoLeasing,
    padron: d.padron,
    emailContacto: vacioANulo(d.emailContacto),
    pendienteContrato: d.pendienteContrato,
    pendienteAnotacionMeratenencia: d.pendienteAnotacionMeratenencia,
    despachoExterno: d.despachoExterno,
    fotocopiaLegalizadaNotaCredito: a?.FotocopiaLegalizadaNotaCredito ?? false,
    fotocopiaLegalizadaCert5594: d.fotocopiaLegalizadaCert5594,
    valorDespachoCorreo: d.valorDespachoCorreo,
    fotocopiaRutBanco: d.fotocopiaRutBanco,
    solicitaDespacho: d.solicitaDespacho,
    fechaRecepcionPadron: vacioANulo(d.fechaRecepcionPadron),
    chkRut: d.chkRut,
    chkEc: d.chkEc,
    netoFactura: d.netoFactura,
    ivaFactura: d.ivaFactura,
    codigoCit: vacioANulo(d.codigoCit),
    informativoSeguro: d.informativoSeguro,
    chkF88: d.chkF88,
    valorF88: d.valorF88,
    imprimirParaDespachoPadron: d.imprimirParaDespachoPadron,
    solicitaDespachoPadron: d.solicitaDespachoPadron,
    codigoDespachoPadron: a?.CodigoDespachoPadron ?? null,
    estadoEntregaPadron: d.estadoEntregaPadron,
    // "-- Seleccione --" of Correo Padrón goes as -1, as the ASP.
    observacionCorreoPadronId: d.observacionCorreoPadronId ?? -1,
    fechaRecepcionPadronP: vacioANulo(d.fechaRecepcionPadronP),
    chkPlacas: d.chkPlacas,
    origen: vacioANulo(d.origen),
    fechaPadron: vacioANulo(d.fechaPadron),
    anoFiltro: d.anoFiltro,
    valorServicioTag: d.valorServicioTag,
    chkCi: d.chkCi,
    rutRepresentanteLegal: d.rutRepresentanteLegal,
    nombreRepresentanteLegal: d.nombreRepresentanteLegal,
    nroValija: d.nroValija,
    entregaValija: d.entregaValija,
    sucursal: vacioANulo(d.sucursal),
    ejecutivo: vacioANulo(d.ejecutivo),
    fechaEntrega: vacioANulo(d.fechaEntrega),
  });

  /**
   * The four despachos, as the ASP (decision of the user): each block reads the despacho of
   * DESPACHO_LEIDO (1, 2, 2, 2) and saves its fields with its own number (1 to 4) under the
   * MaestroDocumentoID it read; the fields the screen does not edit keep what it read.
   */
  const guardarDespachos = async (maestroId: number, despachos: DatosDespacho[]) => {
    const leidos = await leerDespachos(maestroId);
    for (let i = 0; i < DESPACHOS_GUARDADOS; i += 1) {
      const leido = leidos[i] ?? null;
      await repository.guardarDespacho({
        ...despachoAGuardar(i, leido, despachos[i]),
        MaestroDocumentoID: leido?.MaestroDocumentoID ?? -1,
        MaestroID: maestroId,
        NroDespacho: i + 1,
      });
    }
  };

  const guardar = async (
    clienteId: number,
    maestroId: number,
    d: DatosPrimeraInscripcion,
    anterior: PrimeraInscripcionRow | null,
  ): Promise<Ficha> => {
    const status = await repository.guardar(aGuardar(clienteId, maestroId, d, anterior));
    if (status === -100) throw ppuOcupada(d.ppu);
    if (status <= 0)
      throw new Error(`spInsertPrimeraInscripcion returned Status ${String(status)}`);
    await guardarDespachos(status, d.despachos);
    return ficha(clienteId, await existente(clienteId, status));
  };

  return {
    async nueva(clienteId: number): Promise<PrimeraInscripcion> {
      return nueva(clienteId, await reingresoMt.cliente(clienteId));
    },

    /**
     * Filtro of the ASP: one match opens it; several ask for the RUT (nothing is shown). A search by
     * PPU also lists the products of the plate.
     */
    async buscar(clienteId: number, filtro: FiltroPrimeraInscripcion): Promise<Busqueda> {
      const [filas, productos] = await Promise.all([
        repository.buscar(clienteId, filtro),
        filtro.ppu ? comun.productosPpu(filtro.ppu) : Promise.resolve([]),
      ]);
      const [unica] = filas;
      if (filas.length !== 1 || !unica) return { ficha: null, varias: filas.length > 1, productos };
      return { ficha: await ficha(clienteId, unica), varias: false, productos };
    },

    /**
     * The PDFs, as frmPrimeraInscripcion.asp looks them up: "P<ppu>.pdf" (else "<ppu>.pdf"), the
     * TAG one, "P<Nro.Operación>.pdf", and the delivery one, "<Código Despacho Correo>.pdf".
     */
    async archivos(contexto: ContextoCliente, maestroId: number) {
      const { PPU, NroOperacion, CodigoDespachoCorreo } = await existente(
        contexto.clienteId,
        maestroId,
      );
      return enlacesCliente(archivos, contexto, {
        pdf: pdfDePlaca('P', PPU),
        pdfTag: pdfUnico(NroOperacion, 'P'),
        pdfEntrega: pdfUnico(CodigoDespachoCorreo),
      });
    },

    async porId(clienteId: number, maestroId: number): Promise<Ficha> {
      return ficha(clienteId, await existente(clienteId, maestroId));
    },

    /** New one; 409 if the client already has a Primera Inscripción with that plate. */
    async crear(clienteId: number, d: DatosPrimeraInscripcion): Promise<Ficha> {
      const existentes = await repository.buscar(clienteId, { ppu: d.ppu });
      if (existentes.length > 0) throw ppuOcupada(d.ppu);
      return guardar(clienteId, -1, d, null);
    },

    async modificar(clienteId: number, maestroId: number, d: DatosPrimeraInscripcion) {
      return guardar(clienteId, maestroId, d, await existente(clienteId, maestroId));
    },

    /** spDeletePrimeraInscripcion does not filter by client: the record is checked first. */
    async eliminar(clienteId: number, maestroId: number): Promise<void> {
      await existente(clienteId, maestroId);
      const status = await repository.eliminar(maestroId);
      if (status <= 0)
        throw new Error(`spDeletePrimeraInscripcion returned Status ${String(status)}`);
    },

    async modelos(marcaId: number) {
      return repository.modelos(marcaId);
    },

    /** "?" of Cód. CIT: marca, modelo and tipo; carga and asientos only when above 0. */
    async cit(codigo: string) {
      const f = await repository.cit(codigo);
      if (!f) throw new NotFoundError('No existe el Código CIT');
      const positivo = (n: number | null) => (n !== null && n > 0 ? String(n) : null);
      return {
        marcaId: id(f.MarcaID),
        modeloId: id(f.ModeloID),
        tipoVehiculoId: id(f.TipoVehiculoID),
        carga: positivo(f.CARGA),
        asientos: positivo(f.ASIENTOS),
      };
    },

    /** "?" of Rut Cliente: last address of the RUT and its Personas data. */
    async clientePorRut(rut: string) {
      const [direccion, persona] = await Promise.all([
        repository.direccion(rut),
        repository.persona(rut),
      ]);
      return {
        razonSocialCliente: direccion?.RAZONSOCIAL?.trim() ?? null,
        domicilioCliente: direccion?.DIRECCION ?? null,
        numDomicilioCliente: direccion?.NUMERO ?? null,
        complementoCliente: direccion?.COMPLEMENTO ?? null,
        comunaCliente: direccion?.COMUNA ?? null,
        ciudadCliente: direccion?.CIUDAD ?? null,
        persona,
      };
    },

    async catalogos() {
      const nombres = Object.keys(LISTAS) as Lista[];
      const [listas, marcas, observacionesCorreo, montos] = await Promise.all([
        Promise.all(nombres.map((n) => repository.lista(n))),
        repository.marcas(),
        repository.observacionesCorreo(),
        Promise.all((['P', 'T', 'S', 'N', 'D'] as const).map((t) => comun.montos(t))),
      ]);
      const [inscripcion, tramita, servicioTag, notaria, despachoCorreo] = montos;
      return {
        ...(Object.fromEntries(nombres.map((n, i) => [n, listas[i] ?? []])) as Record<
          Lista,
          { id: number; nombre: string }[]
        >),
        marcas,
        observacionesCorreo,
        montos: { inscripcion, tramita, servicioTag, notaria, despachoCorreo },
      };
    },
  };
}

export type PrimeraInscripcionService = ReturnType<typeof createPrimeraInscripcionService>;
