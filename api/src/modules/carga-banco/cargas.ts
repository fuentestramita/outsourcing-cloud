import sql from 'mssql';
import type { ProcInputs, SqlType } from '../../db/exec-proc.js';
import {
  bit,
  decimal,
  digitoRut,
  float,
  int,
  numeric,
  rutDe,
  sinNoAplica,
  smallint,
  vacioANulo,
  vc,
  type LectorFila,
} from './valores.js';

/** Products of the "Producto" list of carga.asp, in its order. */
export const PRODUCTOS = ['P', 'T', 'M', 'A', 'R', 'X', 'D', 'C'] as const;
export type Producto = (typeof PRODUCTOS)[number];

/** -1: load, the procedure checks duplicates. -2: load a duplicate the user ticked. */
export type ModoCarga = -1 | -2;

export interface Contexto {
  clienteId: number;
  modo: ModoCarga;
  /** sp_TipoVehiculo: id of a vehicle type by its name, or null. */
  tipoVehiculo(nombre: string): Promise<number | null>;
}

/** sp_HistoricoCarga parameters of a loaded row. */
export interface Historico {
  tipo: string;
  ppu: string | null;
  nroOperacion: string | null;
  nroFactura: number | null;
}

export interface FilaPreparada {
  entradas: ProcInputs;
  historico?: Historico;
  /** Values shown in the duplicates table, in the order of `titulosDuplicados`. */
  duplicado: string[];
}

export interface Carga {
  producto: Producto;
  nombre: string;
  proc: string;
  status: { nombre: string; tipo: SqlType };
  /** The ASP let the user tick duplicates and load them again. */
  forzable: boolean;
  titulosDuplicados: string[];
  esDuplicado(status: number | null): boolean;
  /** null: the row lacks the key data the ASP checked, so it is not loaded. */
  preparar(fila: LectorFila, ctx: Contexto): Promise<FilaPreparada | null>;
}

/** Placeholder the bank files use for an empty Factura or Tribunal. */
const RELLENO_X = 'x'.repeat(25);

/** Santander: carga Documentos computes the RUT check digit for it (cargaDocumentos.asp). */
const CLIENTE_SANTANDER = 2;

const anoActual = () => new Date().getFullYear();
const duplicado100 = (status: number | null) => status === -100;
const texto = (valor: string | null) => valor ?? '';

/** Factura column with the "xxxx…" placeholder removed; a number for the procedure. */
function factura(l: LectorFila, columna: number): { texto: string; numero: number | null } {
  const valor = l.textoVacio(columna).replaceAll(RELLENO_X, '');
  return { texto: valor, numero: l.numeroDe(vacioANulo(valor), columna) };
}

/** Mera Tenencia: cargabanco.asp. Loads the rows with N° documento (column K). */
const meraTenencia: Carga = {
  producto: 'M',
  nombre: 'Mera Tenencia',
  proc: 'spInsertCargaMeraTenencia',
  status: { nombre: 'Status', tipo: sql.Numeric(18, 0) },
  forzable: true,
  titulosDuplicados: ['PPU', 'N.Documento', 'Rut Mero Tenedor', 'Razón Social Mero Tenedor'],
  esDuplicado: duplicado100,
  preparar(l, ctx) {
    const nDocumento = l.texto(10);
    if (!nDocumento?.trim()) return Promise.resolve(null);
    const ppu = sinNoAplica(l.textoVacio(0));
    const rutMeroTenedor = rutDe(l.texto(1), l.texto(2));
    const anoCausa = (l.texto(8) ?? '0000').replaceAll('0000', '');
    const entradas: ProcInputs = {
      ClienteID: numeric(ctx.clienteId),
      MaestroID: numeric(ctx.modo),
      // spInsertCargaMeraTenencia of odbc.asp sends mid(PPU, 1, 6).
      PPU: vc(8, vacioANulo(ppu)?.slice(0, 6) ?? null),
      NroOperacion: vc(15, nDocumento),
      TipoSolicitudID: vc(1, 'M'),
      RutPropietarioActual: vc(13, rutDe(l.texto(3), l.texto(4))),
      NombreRazonSocialPropietarioActual: vc(500, null),
      DireccionPropietarioActual: vc(255, null),
      NumeroDireccionPropietarioActual: vc(10, null),
      ComplementoDireccionPropietarioActual: vc(128, null),
      ComunaPropietarioActual: vc(255, null),
      CiudadPropietarioActual: vc(255, null),
      TituloMeraTenenciaID: numeric(l.numero(12)),
      CalidadMeraTenenciaID: numeric(l.numero(13)),
      RutMeroTenedor: vc(13, rutMeroTenedor),
      NombreRazonSocialMeroTenedor: vc(500, l.texto(9)),
      RutSolicitante: vc(13, rutDe(l.texto(5), l.texto(6))),
      TelefonoSolicitante: vc(50, l.texto(11)),
      TipoDocumento: numeric(null),
      NaturalezaDocumentoID: numeric(null),
      FechaDocumento: vc(10, null),
      LugarDocumento: vc(255, null),
      AutorizanteDocumentoID: numeric(null),
      Tribunal: vc(255, vacioANulo(l.textoVacio(7).replaceAll(RELLENO_X, ''))),
      AnoCausa: smallint(l.numeroDe(vacioANulo(anoCausa), 8)),
      FechaIngresoRNVM: vc(10, null),
      Folio: numeric(null),
      EstadoRNVMID: numeric(6),
      FechaRecepcionBanco: vc(10, l.texto(19)),
      Observaciones: vc(1024, null),
      URLPdf: vc(1024, null),
      FechaAnotacion: vc(10, null),
      NroMotor: vc(50, l.texto(14)),
      NroChasis: vc(50, l.texto(15)),
      NroSerie: vc(50, l.texto(16)),
      Origen: vc(50, l.texto(17)),
      FechaCargaBanco: vc(10, l.texto(18)),
      AnoFiltro: int(l.numero(20)),
      NroDocumento: int(l.numero(21)),
    };
    return Promise.resolve({
      entradas,
      historico: { tipo: 'M', ppu, nroOperacion: nDocumento, nroFactura: null },
      duplicado: [ppu, nDocumento, rutMeroTenedor, texto(l.texto(9))],
    });
  },
};

/** Primera Inscripción: cargabancoPrimera.asp (52 columns). */
const primeraInscripcion: Carga = {
  producto: 'P',
  nombre: 'Primera Inscripcion',
  proc: 'spCargaBancoPrimeraInscripcion',
  status: { nombre: 'Status', tipo: sql.Int },
  forzable: true,
  titulosDuplicados: ['PPU', 'N.Operación', 'Factura', 'Rut', 'Razón Social'],
  esDuplicado: duplicado100,
  async preparar(l, ctx) {
    const ppu = sinNoAplica(l.textoVacio(0)).replaceAll('\r\n', '');
    const nroOperacion = l.textoVacio(1);
    const nroFactura = factura(l, 2);
    if (![ppu, nroOperacion, nroFactura.texto, l.textoVacio(3)].some((v) => v.trim() !== '')) {
      return null;
    }
    const rut = rutDe(l.texto(3), l.texto(4));
    const correlativoCarga = l.numero(42);
    const entradas: ProcInputs = {
      MaestroID: numeric(ctx.modo),
      ClienteID: numeric(ctx.clienteId),
      PPU: vc(8, vacioANulo(ppu)),
      NroOperacion: vc(15, vacioANulo(nroOperacion)),
      NroFactura: numeric(nroFactura.numero),
      FechaRecepcionBanco: vc(10, l.texto(6)),
      // Correlativo de carga 5 goes in state 1, the rest in state 2.
      EstadoRNVMID: numeric(correlativoCarga === 5 ? 1 : 2),
      TipoVehiculoID: numeric(await ctx.tipoVehiculo(l.texto(7) ?? '-1')),
      RutAdquirente: vc(13, rut),
      NombreRazonSocialAdquirente: vc(500, l.texto(5)),
      RutCliente: vc(13, l.texto(8)),
      RazonSocialCliente: vc(500, l.texto(9)),
      DomicilioCliente: vc(255, l.texto(10)),
      NumDomicilioCliente: vc(25, l.texto(11)),
      ComplementoCliente: vc(128, l.texto(12)),
      ComunaCliente: vc(255, l.texto(13)),
      CiudadCliente: vc(255, l.texto(14)),
      VencimientoContrato: vc(10, l.texto(15)),
      CodigoCliente: vc(20, l.texto(16)),
      Ejecutivo: vc(255, l.texto(17)),
      Sucursal: vc(255, l.texto(18)),
      CertificadoHomoligacion: vc(50, l.texto(19)),
      Marca: int(l.numero(20)),
      Modelo: int(l.numero(21)),
      NroMotor: vc(50, l.texto(22)),
      NroChasis: vc(50, l.texto(23)),
      NroVin: vc(50, l.texto(24)),
      Color: vc(50, l.texto(25)),
      Traccion: vc(50, l.texto(26)),
      DisposicionEjes: vc(50, l.texto(27)),
      TipoCarroceria: int(l.numero(28)),
      AnoFabricacion: int(l.numero(29)),
      Peso: numeric(l.numero(30)),
      CapacidadCarga: numeric(l.numero(31)),
      TipoCombustible: int(l.numero(32)),
      PotenciaMotor: vc(50, l.texto(33)),
      RutEmisorAdq: vc(13, l.texto(34)),
      RazonSocialAqd: vc(255, l.texto(35)),
      DireccionAdquirente: vc(255, l.texto(36)),
      NumeroDireccionAdq: vc(25, l.texto(37)),
      ComunaAdquirente: vc(60, l.texto(38)),
      Contacto: vc(128, l.texto(39)),
      TelefonoContacto: vc(60, l.texto(40)),
      SolicitaDespacho: bit(l.si(41)),
      CorrelativoCarga: int(correlativoCarga),
      FechaRecepcionPadron: vc(10, l.texto(43)),
      F88: bit(l.si(44)),
      ValorPagadoF88: decimal(10, 2, l.numero(45)),
      ImprimirParaDespachoPadron: bit(l.si(46)),
      SolicitaDespachoPadron: bit(l.si(47)),
      FechaRecepcion: vc(10, l.texto(48)),
      Origen: vc(50, l.texto(49)),
      AnoFiltro: int(l.numero(50) ?? anoActual()),
      chkTAG: bit(l.si(51)),
    };
    return {
      entradas,
      historico: { tipo: 'P', ppu, nroOperacion, nroFactura: nroFactura.numero },
      duplicado: [ppu, nroOperacion, nroFactura.texto, rut, texto(l.texto(5))],
    };
  },
};

/**
 * Transferencia: cargaBancoTransferencia.asp (columns A to AF) plus the 11 vehicle columns the
 * procedure now requires, in its order, in AG to AQ (decision of the user, 2026-12-16).
 */
const transferencia: Carga = {
  producto: 'T',
  nombre: 'Transferencia',
  proc: 'spCargaBancoTransferencias',
  status: { nombre: 'Status', tipo: sql.Int },
  forzable: true,
  titulosDuplicados: ['PPU', 'N.Operación', 'Factura', 'Rut', 'Razón Social'],
  // -101 was told apart in the ASP table; the procedure only returns -100.
  esDuplicado: (status) => status === -100 || status === -101,
  preparar(l, ctx) {
    const ppu = sinNoAplica(l.textoVacio(0));
    if (ppu.trim() === '') return Promise.resolve(null);
    const nroOperacion = l.textoVacio(1);
    const nroFactura = factura(l, 2);
    const rutEmisor = `${l.textoVacio(3)}-${l.textoVacio(4)}`;
    const rutCliente = l.textoVacio(8);
    // When the client is the issuer, its name is the issuer's.
    const razonSocialCliente =
      l.texto(8) !== null && rutCliente === rutEmisor ? l.texto(5) : l.texto(17);
    // With "cesión de derechos" the buyer's RUT is not loaded.
    const cesion = l.si(25);
    const entradas: ProcInputs = {
      MaestroID: numeric(ctx.modo),
      ClienteID: numeric(ctx.clienteId),
      PPU: vc(8, ppu),
      NroOperacion: vc(15, nroOperacion),
      NroFactura: numeric(nroFactura.numero ?? 0),
      RUTEMISOR: vc(15, rutEmisor),
      NOMBREEMISOR: vc(500, l.textoVacio(5)),
      FECHARECEPCIONBANCO: vc(10, l.textoVacio(6)),
      // No longer read by the procedure (it uses @TipoVehiculo).
      TIPODEVEHICULOOLD: numeric(null),
      RUTCLIENTE: vc(15, rutCliente),
      ORIGEN: vc(50, l.textoVacio(9)),
      Ejecutivo: vc(255, l.textoVacio(11)),
      Sucursal: vc(255, l.textoVacio(12)),
      CorrelativoCarga: smallint(l.numero(13) ?? 0),
      CONTACTOCLIENTE: vc(128, l.textoVacio(14)),
      TELEFONOCLIENTE: vc(30, l.textoVacio(15)),
      SolicitaDespacho: bit(l.si(16)),
      RAZONSOCIALCLIENTE: vc(255, texto(razonSocialCliente)),
      DIRECCIONCLIENTE: vc(255, l.textoVacio(18)),
      NUMERO: vc(255, l.textoVacio(19)),
      COMPLEMENTO: vc(128, l.textoVacio(20)),
      COMUNA: vc(255, l.textoVacio(21)),
      CIUDAD: vc(255, l.textoVacio(22)),
      EMAIL: vc(128, l.textoVacio(23)),
      RUTADQUIRENTE: vc(15, cesion ? '' : l.textoVacio(24)),
      CESIONDERECHO: bit(cesion),
      CODIGOCLIENTE: vc(20, l.textoVacio(10)),
      F88: bit(l.si(26)),
      ValorPagadoF88: decimal(10, 2, l.numero(27) ?? 0),
      AnoFiltro: int(l.numero(28) ?? anoActual()),
      RazonSocialAdquirente: vc(255, l.texto(29)),
      PrecioVenta: decimal(10, 2, l.numero(30) ?? 0),
      AvaluoFiscal: decimal(18, 2, l.numero(31) ?? 0),
      Limitaciones: bit(l.si(32)),
      MeraTenencia: bit(l.si(33)),
      Multas: bit(l.si(34)),
      // The type by name; when the new column is empty, the old one (column H).
      TipoVehiculo: vc(128, l.texto(35) ?? l.texto(7)),
      AnoFabricacion: numeric(l.numero(36)),
      Marca: vc(128, l.texto(37)),
      Modelo: vc(128, l.texto(38)),
      Color: vc(128, l.texto(39)),
      NroMotor: vc(128, l.texto(40)),
      NroChasis: vc(128, l.texto(41)),
      NroSerieVin: vc(128, l.texto(42)),
    };
    return Promise.resolve({
      entradas,
      historico: { tipo: 'T', ppu, nroOperacion, nroFactura: nroFactura.numero },
      duplicado: [ppu, nroOperacion, nroFactura.texto, rutCliente, texto(razonSocialCliente)],
    });
  },
};

/** Alzamiento and Reingreso: same file (PPU, N° operación, fecha de recepción) and parameters. */
function cargaSimple(
  producto: 'A' | 'R',
  nombre: string,
  proc: string,
  titulosDuplicados: string[],
  duplicado: (l: LectorFila, ppu: string, nroOperacion: string) => string[],
): Carga {
  return {
    producto,
    nombre,
    proc,
    status: { nombre: 'Status', tipo: sql.Int },
    forzable: true,
    titulosDuplicados,
    esDuplicado: duplicado100,
    preparar(l, ctx) {
      const ppu = sinNoAplica(l.textoVacio(0));
      if (ppu.trim() === '') return Promise.resolve(null);
      const nroOperacion = l.textoVacio(1);
      return Promise.resolve({
        entradas: {
          MaestroID: numeric(ctx.modo),
          ClienteID: numeric(ctx.clienteId),
          PPU: vc(8, ppu),
          NroOperacion: vc(15, vacioANulo(nroOperacion)),
          FechaRecepcionBanco: vc(10, l.texto(6)),
        },
        historico: { tipo: producto, ppu, nroOperacion, nroFactura: 0 },
        duplicado: duplicado(l, ppu, nroOperacion),
      });
    },
  };
}

const alzamiento = cargaSimple(
  'A',
  'Alzamiento',
  'spCargaBancoAlzamiento',
  ['PPU', 'N.Operación', 'Factura', 'Rut', 'Razón Social'],
  (l, ppu, nroOperacion) => [
    ppu,
    nroOperacion,
    l.textoVacio(2),
    rutDe(l.texto(3), l.texto(4)),
    l.textoVacio(5),
  ],
);

// The ASP recorded the Reingreso history as "T"; it goes as "R" (decision of the user).
const reingreso = cargaSimple(
  'R',
  'Reingreso',
  'spCargaBancoReingreso',
  ['PPU', 'N.Operación', 'Fecha Recepción'],
  (l, ppu, nroOperacion) => [ppu, nroOperacion, l.textoVacio(6)],
);

/** PRE-TRANSFERENCIA: cargaPRETRANSFERENCIA.asp. Duplicates are reported, not loaded again. */
const preTransferencia: Carga = {
  producto: 'X',
  nombre: 'PRE-TRANSFERENCIA',
  proc: 'spCargaPRETT',
  status: { nombre: 'Status', tipo: sql.Int },
  forzable: false,
  titulosDuplicados: ['PPU', 'N.Operación'],
  esDuplicado: duplicado100,
  preparar(l, ctx) {
    const ppu = sinNoAplica(l.textoVacio(13).trim() + l.textoVacio(12).trim());
    if (ppu.trim() === '') return Promise.resolve(null);
    return Promise.resolve({
      entradas: {
        ClienteID: numeric(ctx.clienteId),
        MaestroID: numeric(-1),
        PPU: vc(8, ppu),
        NroOperacion: numeric(l.numero(0)),
        TipoSolicitudID: vc(1, 'T'),
        RutAdquirente: vc(13, `${l.textoVacio(1)}-${l.textoVacio(2)}`),
        NombreRazonSocialAdquirente: vc(500, l.texto(6)),
        DireccionAdquirente: vc(255, l.texto(3)),
        ComunaAdquirente: vc(255, l.texto(4)),
        CiudadAdquirente: vc(255, l.texto(5)),
        CodigoMoneda: smallint(l.numero(7)),
        ValorCuota: vc(20, l.texto(8)),
        IVA: vc(20, l.texto(9)),
        EstadoOperacion: vc(50, l.texto(10)),
        DescripcionBien: vc(1024, l.texto(11)),
        DigitoPPU: vc(1, l.texto(14)),
        Origen: vc(50, l.texto(15)),
        PrecioVenta: numeric(l.numero(17)),
        AvaluoFiscal: float(l.numero(18)),
      },
      duplicado: [ppu, l.textoVacio(0)],
    });
  },
};

/** Carga Direcciones Despacho Correo: cargaDespachoCorreo.asp. Not tied to the client. */
const despachoCorreo: Carga = {
  producto: 'D',
  nombre: 'Carga Direcciones Despacho Correo',
  proc: 'spInsertDespachoCorreo',
  status: { nombre: 'Status', tipo: sql.SmallInt },
  forzable: false,
  titulosDuplicados: [],
  esDuplicado: () => false,
  preparar(l) {
    // Without dash the check digit is added; then right("0" & rut, 10), as the ASP.
    const valor = l.texto(0);
    const rut = valor === null || valor.includes('-') ? valor : `${valor}-${digitoRut(valor)}`;
    const siExacto = (columna: number) => l.texto(columna) === 'SI';
    return Promise.resolve({
      entradas: {
        RutCliente: vc(15, `0${rut ?? ''}`.slice(-10)),
        NombreRazonSocialCliente: vc(255, l.texto(1)),
        NOperacion: vc(15, l.texto(2)),
        Direccion: vc(255, l.texto(3)),
        Comuna: vc(128, l.texto(4)),
        Ciudad: vc(128, l.texto(5)),
        Contacto: vc(255, l.texto(6)),
        TelefonoContacto: vc(30, l.texto(7)),
        EmailContacto: vc(255, l.texto(8)),
        TienePPU: bit(siExacto(13)),
        TieneDelivery: bit(siExacto(14)),
        Replegal1: vc(255, l.texto(15)),
        Replegal2: vc(255, l.texto(16)),
        Replegal3: vc(255, l.texto(17)),
        Replegal4: vc(255, l.texto(18)),
        Replegal5: vc(255, l.texto(19)),
        Replegal6: vc(255, l.texto(20)),
      },
      duplicado: [],
    });
  },
};

/** Carga Documentos: cargaDocumentos.asp. Loads the rows with RUT. */
const documentos: Carga = {
  producto: 'C',
  nombre: 'Carga Documentos',
  proc: 'spInsertCargaDocumento',
  status: { nombre: 'status', tipo: sql.Int },
  forzable: false,
  titulosDuplicados: ['Rut Cliente', 'N.Operación'],
  esDuplicado: duplicado100,
  preparar(l, ctx) {
    const valor = l.texto(0);
    if (valor === null) return Promise.resolve(null);
    const digito = l.texto(1);
    let rut = valor;
    if (ctx.clienteId === CLIENTE_SANTANDER) {
      rut = `${valor.replaceAll('.', '').replaceAll('-', '')}-${digitoRut(valor)}`;
    } else if (digito?.trim()) {
      rut = `${valor}-${digito}`;
    }
    return Promise.resolve({
      entradas: {
        ClienteID: numeric(ctx.clienteId),
        RutCliente: vc(13, rut),
        NroOperacion: vc(15, l.texto(2)),
        FechaRecepcionBanco: vc(10, l.texto(3)),
        Origen: vc(590, l.texto(4)),
      },
      duplicado: [rut, l.textoVacio(2)],
    });
  },
};

export const CARGAS: Readonly<Record<Producto, Carga>> = {
  P: primeraInscripcion,
  T: transferencia,
  M: meraTenencia,
  A: alzamiento,
  R: reingreso,
  X: preTransferencia,
  D: despachoCorreo,
  C: documentos,
};
