import { AppError, NotFoundError, ValidationError } from '../../shared/errors.js';
import {
  enlacesCliente,
  pdfDePlaca,
  pdfUnico,
  type ContextoCliente,
} from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import {
  idsObservaciones,
  materialDelCliente,
  textoNumero,
  vacioANulo,
} from '../formulario-producto/comun.schemas.js';
import type {
  DatosCliente,
  ReingresoMeraTenenciaRepository,
} from '../reingreso-mera-tenencia/reingreso-mera-tenencia.repository.js';
import {
  ANOTACION_INICIAL,
  CALIDAD_INICIAL,
  ESTADO_CONTRATO,
  LUGAR_DOCUMENTO,
  NATURALEZA_INICIAL,
  TIPO_DOCUMENTO_INICIAL,
  TITULO_INICIAL,
  lugarNuevo,
  notarioDelCliente,
  origenNuevo,
  tramitaContrato,
  tramitaNueva,
  type SolicitanteContrato,
} from './mera-tenencia.config.js';
import type {
  ContratoRow,
  GuardarMeraTenencia,
  MeraTenenciaRepository,
  MeraTenenciaRow,
} from './mera-tenencia.repository.js';
import type { CrearContrato, DatosMeraTenencia } from './mera-tenencia.schemas.js';

export interface MeraTenencia {
  /** null = not saved yet (new, from the Primera Inscripción or the template of a contract). */
  id: number | null;
  anoFiltro: number;
  nroOperacion: string;
  ppu: string;
  ppuDv: string;
  origen: string;
  /** Estado of the Primera Inscripción of the plate (shown only). */
  estadoPrimera: string;
  nroBienes: string;
  nroSolicitud: string;
  nroDocumento: string;
  fechaSolicitud: string;
  chkRut: boolean;
  chkEc: boolean;
  fechaDocumento: string;
  rutPropietario: string;
  razonSocialPropietario: string;
  lugarDocumentoId: number | null;
  notarioId: number | null;
  tribunal: string;
  anoCausa: string;
  /** Amounts written as the lists show them ("0,4"). */
  valorTramita: string;
  valorNotaria: string;
  valorAnotacion: string;
  tituloMeraTenenciaId: number | null;
  calidadMeroTenedorId: number | null;
  razonSocialMeroTenedor: string;
  rutMeroTenedor: string;
  rutSolicitante: string;
  telefonoSolicitante: string;
  tipoDocumentoId: number | null;
  naturalezaDocumentoId: number | null;
  /** Read-only in the ASP: shown and kept as stored. */
  fechaIngresoRnvm: string;
  folio: string;
  estadoId: number | null;
  anulaEnvioRegistro: boolean;
  /** Read-only in the ASP: shown and kept as stored. */
  fechaAnotacion: string;
  fechaRecepcionBanco: string;
  observaciones: string;
  /** Names of the PDFs only (no download yet, CLAUDE.md §10.1). */
  pdf: string;
  pdfContrato: string;
  correlativo: string;
  fechaDigitado: string;
  observacionesLimbo: number[];
  enviarRegistro: boolean;
}

export interface BusquedaMeraTenencia {
  meraTenencia: MeraTenencia | null;
  /** The client has no Mera Tenencia: the data come from its Primera Inscripción (as the ASP). */
  desdePrimera: boolean;
  productos: string[];
}

export interface PpuContrato {
  /** '' = a row of the contract still without plate. */
  ppu: string;
  ppuDv: string;
  estadoPrimera: string;
  estadoMeraTenencia: string;
  /** It already has a Mera Tenencia: it cannot be assigned. */
  existe: boolean;
}

export interface BusquedaContrato {
  /** Data proposed for the Mera Tenencias to create. */
  plantilla: MeraTenencia;
  ppus: PpuContrato[];
}

const valorId = (n: number | null) => (n !== null && n > 0 ? n : null);
/** A float as the ASP lists show it (cstr with a comma): 0.4 → "0,4". */
const textoMonto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
const pdfContrato = (nroOperacion: string) => (nroOperacion ? `M${nroOperacion}.pdf` : '');

/**
 * Row → form, with the corrections frmMeraTenencia.asp makes when it shows one: an ID 0 of Título
 * or Calidad is shown as the first one, and an empty Tipo, Naturaleza, Lugar or Autorizante takes
 * the value of a new one.
 */
function aMeraTenencia(f: MeraTenenciaRow, clienteId: number): MeraTenencia {
  const nroOperacion = f.NroOperacion ?? '';
  const ceroAInicial = (n: number | null, inicial: number) => (n === 0 ? inicial : valorId(n));
  return {
    id: f.DesdePrimera ? null : f.MaestroID,
    anoFiltro: f.AnoFiltro ?? -1,
    nroOperacion,
    ppu: f.PPU ?? '',
    ppuDv: f.PPUDV ?? '',
    origen: f.Origen ?? '',
    estadoPrimera: f.EstadoPrimera ?? '',
    nroBienes: textoNumero(f.NroBienes ?? 0),
    nroSolicitud: textoNumero(f.NroSolicitudRNVM),
    nroDocumento: textoNumero(f.NroDocumento),
    fechaSolicitud: f.FechaSolicitudRNVM ?? '',
    chkRut: f.chkRut ?? false,
    chkEc: f.chkEC ?? false,
    fechaDocumento: f.FechaDocumento ?? '',
    rutPropietario: f.RutPropietarioActual ?? '',
    razonSocialPropietario: f.NombreRazonSocialPropietarioActual ?? '',
    lugarDocumentoId: valorId(f.LugarDocumentoID) ?? LUGAR_DOCUMENTO,
    notarioId: valorId(f.AutorizanteDocumentoID) ?? notarioDelCliente(clienteId),
    tribunal: f.Tribunal ?? '',
    anoCausa: textoNumero(f.AnoCausa),
    valorTramita: textoMonto(f.ValorTramita),
    valorNotaria: textoMonto(f.ValorNotaria),
    valorAnotacion: textoMonto(f.ValorAnotacion),
    tituloMeraTenenciaId: ceroAInicial(f.TituloMeraTenenciaID, TITULO_INICIAL),
    calidadMeroTenedorId: ceroAInicial(f.CalidadMeraTenenciaID, CALIDAD_INICIAL),
    razonSocialMeroTenedor: f.NombreRazonSocialMeroTenedor ?? '',
    rutMeroTenedor: f.RutMeroTenedor ?? '',
    rutSolicitante: f.RutSolicitante ?? '',
    telefonoSolicitante: f.TelefonoSolicitante ?? '',
    tipoDocumentoId: valorId(f.TipoDocumentoID) ?? TIPO_DOCUMENTO_INICIAL,
    naturalezaDocumentoId: valorId(f.NaturalezaDocumentoID) ?? NATURALEZA_INICIAL,
    fechaIngresoRnvm: f.FechaIngresoRNVM ?? '',
    folio: textoNumero(f.Folio),
    estadoId: valorId(f.EstadoRNVMID),
    anulaEnvioRegistro: f.EnviadoRegistro ?? false,
    fechaAnotacion: f.FechaAnotacion ?? '',
    fechaRecepcionBanco: f.FechaRecepcionBanco ?? '',
    observaciones: f.Comentario ?? '',
    pdf: f.URLPdf ?? '',
    pdfContrato: pdfContrato(nroOperacion),
    correlativo: textoNumero(f.CorrelativoEntrega),
    fechaDigitado: f.FechaDigitado ?? '',
    observacionesLimbo: idsObservaciones(f.ObservacionesLimbo),
    enviarRegistro: f.EnviarRegistro ?? false,
  };
}

/** A new Mera Tenencia with the values frmMeraTenencia.asp proposes for the client. */
function nueva(clienteId: number, cliente: DatosCliente | null): MeraTenencia {
  return {
    id: null,
    anoFiltro: new Date().getFullYear(),
    nroOperacion: '',
    ppu: '',
    ppuDv: '',
    origen: origenNuevo(clienteId),
    estadoPrimera: '',
    nroBienes: '',
    nroSolicitud: '',
    nroDocumento: '',
    fechaSolicitud: '',
    chkRut: false,
    chkEc: false,
    fechaDocumento: '',
    // The ASP leaves the RUT and name of the client in a new one.
    rutPropietario: cliente?.rut ?? '',
    razonSocialPropietario: cliente?.nombre ?? '',
    lugarDocumentoId: lugarNuevo(clienteId),
    notarioId: notarioDelCliente(clienteId),
    tribunal: '',
    anoCausa: '',
    valorTramita: tramitaNueva(clienteId),
    valorNotaria: '',
    valorAnotacion: ANOTACION_INICIAL,
    tituloMeraTenenciaId: TITULO_INICIAL,
    calidadMeroTenedorId: CALIDAD_INICIAL,
    razonSocialMeroTenedor: '',
    rutMeroTenedor: '',
    rutSolicitante: '',
    telefonoSolicitante: '',
    tipoDocumentoId: TIPO_DOCUMENTO_INICIAL,
    naturalezaDocumentoId: NATURALEZA_INICIAL,
    fechaIngresoRnvm: '',
    folio: '',
    estadoId: null,
    anulaEnvioRegistro: false,
    fechaAnotacion: '',
    fechaRecepcionBanco: '',
    observaciones: '',
    pdf: '',
    pdfContrato: '',
    correlativo: '',
    fechaDigitado: '',
    observacionesLimbo: [],
    enviarRegistro: false,
  };
}

const aPpuContrato = (r: ContratoRow): PpuContrato => ({
  ppu: r.PPU ?? '',
  ppuDv: r.PPUDV ?? '',
  estadoPrimera: r.EstadoPI ?? '',
  estadoMeraTenencia: r.EstadoMT ?? '',
  existe: r.Existe === 1,
});

/** A row of the contract that can be assigned: a Primera Inscripción without Mera Tenencia. */
const asignable = (r: ContratoRow) => r.PPU !== null && r.Existe === 0;

const numeroONulo = (v: string) => (v === '' ? null : Number(v));

export function createMeraTenenciaService(
  repository: MeraTenenciaRepository,
  reingresoMt: ReingresoMeraTenenciaRepository,
  comun: ComunRepository,
  solicitante: SolicitanteContrato,
  archivos: ArchivosService,
) {
  /** The first saved Mera Tenencia of the plate (not the data of the Primera Inscripción). */
  const guardado = async (clienteId: number, ppu: string) => {
    const fila = await repository.datos(clienteId, ppu);
    return fila && !fila.DesdePrimera ? fila : null;
  };

  const existente = async (clienteId: number, id: number) => {
    const fila = await repository.datosPorId(clienteId, id);
    if (!fila) throw new NotFoundError('No existe esa Mera Tenencia');
    return fila;
  };

  const ppuOcupada = (ppu: string) =>
    new AppError(
      `La patente ${ppu} ya tiene una Mera Tenencia en ese contrato`,
      409,
      'PPU_EXISTE',
      [{ path: 'ppu', message: 'PPU ya Existe' }],
    );

  /** spInsertMeraTenencia looks the plate up with its operation number: same contract → 409. */
  const yaEnElContrato = async (clienteId: number, ppu: string, nroOperacion: string) => {
    if (nroOperacion === '') {
      const fila = await guardado(clienteId, ppu);
      return fila !== null && !fila.NroOperacion;
    }
    const lista = await repository.contrato(clienteId, nroOperacion);
    return lista.some((r) => r.MaestroID > 0 && r.PPU === ppu);
  };

  /**
   * The data to store. As the ASP: the address of the "propietario actual" (its fields are
   * commented out) and an empty RUT or name are the client's, and Origen is BGL for client 8.
   * Fecha Ingreso RNVM and Fecha Anotación are read-only: they keep the stored value.
   */
  const aGuardar = (
    clienteId: number,
    d: Omit<DatosMeraTenencia, 'ppu' | 'ppuDv'>,
    cliente: DatosCliente | null,
    anterior: MeraTenenciaRow | null,
  ): Omit<GuardarMeraTenencia, 'id' | 'ppu' | 'ppuDv' | 'pdf'> => ({
    clienteId,
    nroDocumento: d.nroDocumento,
    rutPropietario: vacioANulo(d.rutPropietario || (cliente?.rut ?? '')),
    razonSocialPropietario: vacioANulo(d.razonSocialPropietario || (cliente?.nombre ?? '')),
    direccion: cliente?.direccion ?? null,
    numeroDireccion: cliente?.numero ?? null,
    complemento: cliente?.complemento ?? null,
    comuna: cliente?.comuna ?? null,
    ciudad: cliente?.ciudad ?? null,
    tituloMeraTenenciaId: d.tituloMeraTenenciaId ?? -1,
    calidadMeroTenedorId: d.calidadMeroTenedorId ?? -1,
    rutMeroTenedor: vacioANulo(d.rutMeroTenedor),
    razonSocialMeroTenedor: vacioANulo(d.razonSocialMeroTenedor),
    rutSolicitante: vacioANulo(d.rutSolicitante),
    telefonoSolicitante: vacioANulo(d.telefonoSolicitante),
    tipoDocumentoId: d.tipoDocumentoId ?? -1,
    naturalezaDocumentoId: d.naturalezaDocumentoId ?? -1,
    fechaDocumento: vacioANulo(d.fechaDocumento),
    lugarDocumentoId: d.lugarDocumentoId === null ? null : String(d.lugarDocumentoId),
    notarioId: d.notarioId ?? -1,
    tribunal: vacioANulo(d.tribunal),
    anoCausa: d.anoCausa,
    fechaIngresoRnvm: anterior?.FechaIngresoRNVM ?? null,
    folio: d.folio,
    estadoId: d.estadoId ?? -1,
    fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
    observaciones: vacioANulo(d.observaciones),
    fechaAnotacion: anterior?.FechaAnotacion ?? null,
    nroOperacion: vacioANulo(d.nroOperacion),
    origen: vacioANulo(materialDelCliente(clienteId, d.origen)),
    anulaEnvioRegistro: d.anulaEnvioRegistro,
    enviarRegistro: d.enviarRegistro,
    correlativo: d.correlativo,
    // Not on the screen: kept (the ASP sent it empty and erased it).
    reenviarLimbo: anterior?.ReenviarLimbo ?? null,
    observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
    valorNotaria: d.valorNotaria,
    valorTramita: d.valorTramita,
    valorAnotacion: d.valorAnotacion,
    nroSolicitud: d.nroSolicitud,
    fechaSolicitud: vacioANulo(d.fechaSolicitud),
    chkRut: d.chkRut,
    chkEc: d.chkEc,
    nroBienes: d.nroBienes,
    anoFiltro: d.anoFiltro,
  });

  const guardar = async (
    clienteId: number,
    id: number,
    d: DatosMeraTenencia,
    anterior: MeraTenenciaRow | null,
  ) => {
    const cliente = await reingresoMt.cliente(clienteId);
    const guardada = await repository.guardar({
      ...aGuardar(clienteId, d, cliente, anterior),
      id,
      ppu: d.ppu,
      ppuDv: vacioANulo(d.ppuDv),
      // As the ASP: the PDF is always named after the plate.
      pdf: `${d.ppu}.pdf`,
    });
    const leido = await repository.datosPorId(clienteId, guardada);
    if (!leido) throw new Error('spInsertMeraTenencia did not leave the Mera Tenencia readable');
    return aMeraTenencia(leido, clienteId);
  };

  return {
    async nueva(clienteId: number): Promise<MeraTenencia> {
      return nueva(clienteId, await reingresoMt.cliente(clienteId));
    },

    async buscar(clienteId: number, ppu: string): Promise<BusquedaMeraTenencia> {
      const [fila, productos] = await Promise.all([
        repository.datos(clienteId, ppu),
        comun.productosPpu(ppu),
      ]);
      return {
        meraTenencia: fila ? aMeraTenencia(fila, clienteId) : null,
        desdePrimera: fila?.DesdePrimera ?? false,
        productos,
      };
    },

    /** One record by its ID, as the links of the Listado Maestro (modo buscaEspecifico). */
    async abrir(clienteId: number, id: number): Promise<MeraTenencia> {
      return aMeraTenencia(await existente(clienteId, id), clienteId);
    },

    /** New one; 409 if the client already has that plate in that contract ("PPU ya Existe"). */
    async crear(clienteId: number, d: DatosMeraTenencia) {
      if (await yaEnElContrato(clienteId, d.ppu, d.nroOperacion)) throw ppuOcupada(d.ppu);
      return guardar(clienteId, -1, d, null);
    },

    async modificar(clienteId: number, id: number, d: DatosMeraTenencia) {
      return guardar(clienteId, id, d, await existente(clienteId, id));
    },

    /**
     * The PDFs, as frmMeraTenencia.asp looks them up: "M<ppu>.pdf" (else "<ppu>.pdf") and the
     * contract, "M<Nro.Operación>.pdf".
     */
    async archivos(contexto: ContextoCliente, id: number) {
      const { PPU, NroOperacion } = await existente(contexto.clienteId, id);
      return enlacesCliente(archivos, contexto, {
        pdf: pdfDePlaca('M', PPU ?? ''),
        pdfContrato: pdfUnico(NroOperacion, 'M'),
      });
    },

    /** The PDF of each plate of a contract ("P<ppu>.pdf", as the ASP's table), by plate. */
    async archivosContrato(contexto: ContextoCliente, nroOperacion: string) {
      const placas = (await repository.contrato(contexto.clienteId, nroOperacion))
        .map((f) => (f.PPU ?? '').trim())
        .filter(Boolean);
      return {
        ppus: await enlacesCliente(
          archivos,
          contexto,
          Object.fromEntries(placas.map((p) => [p, pdfUnico(p, 'P')])),
        ),
      };
    },

    async eliminar(clienteId: number, id: number): Promise<void> {
      await existente(clienteId, id);
      await comun.eliminar(clienteId, id);
    },

    /**
     * Search by contract number, as frmMeraTenencia.asp: the plates of the contract and a form
     * filled with its first Mera Tenencia (or a new one), with the mero tenedor of the client of
     * the Primera Inscripción of its first plate (or of the contract itself) and Estado 6.
     */
    async contrato(clienteId: number, nroOperacion: string): Promise<BusquedaContrato> {
      const lista = await repository.contrato(clienteId, nroOperacion);
      const primeraFila = lista[0];
      if (!primeraFila) throw new NotFoundError('No existe los Datos Solicitados');
      const [base, cliente, primera] = await Promise.all([
        repository.datosContrato(clienteId, nroOperacion),
        reingresoMt.cliente(clienteId),
        primeraFila.PPU ? repository.primera(clienteId, primeraFila.PPU) : Promise.resolve(null),
      ]);
      const p = base ? aMeraTenencia(base, clienteId) : nueva(clienteId, cliente);
      const deLaPrimera = primera
        ? {
            rutMeroTenedor: primera.RutCliente ?? '',
            razonSocialMeroTenedor: primera.RazonSocialCliente ?? '',
            estadoPrimera: primera.Estado ?? '',
          }
        : {
            rutMeroTenedor: primeraFila.RutMeroTenedor ?? '',
            razonSocialMeroTenedor: primeraFila.NombrerazonSocialMerotenedor ?? '',
            rutSolicitante: solicitante.rut ?? p.rutSolicitante,
            fechaRecepcionBanco: primeraFila.FechaRecepcionBanco ?? '',
            origen: primeraFila.Origen ?? '',
          };
      return {
        plantilla: {
          ...p,
          ...deLaPrimera,
          id: null,
          nroOperacion,
          estadoId: ESTADO_CONTRATO,
          telefonoSolicitante: solicitante.telefono ?? p.telefonoSolicitante,
          ppu: '',
          ppuDv: '',
          folio: '',
          correlativo: '',
          fechaAnotacion: '',
          nroSolicitud: '',
          fechaSolicitud: '',
          valorTramita: tramitaContrato(clienteId) ?? p.valorTramita,
          valorAnotacion: ANOTACION_INICIAL,
          pdf: '',
          pdfContrato: pdfContrato(nroOperacion),
          fechaDigitado: '',
        },
        ppus: lista.map(aPpuContrato),
      };
    },

    /**
     * "Crear Mera Tenencias": one per plate with the data of the form, in order and stopping at the
     * first error, as the ASP. Marked plates fill first the rows of the contract still without plate
     * (MaestroID -9); typed ones are created (-1). If none is marked, the typed ones fill those rows.
     */
    async crearContrato(clienteId: number, nroOperacion: string, body: CrearContrato) {
      const [lista, cliente, plantilla] = await Promise.all([
        repository.contrato(clienteId, nroOperacion),
        reingresoMt.cliente(clienteId),
        repository.datosContrato(clienteId, nroOperacion),
      ]);
      const asignables = new Map(lista.filter(asignable).map((r) => [r.PPU, r.PPUDV]));
      const ajenas = body.asignar.filter((ppu) => !asignables.has(ppu));
      if (ajenas.length > 0) {
        throw new ValidationError(
          [{ path: 'asignar', message: `No asignables: ${ajenas.join(', ')}` }],
          'Hay PPU que no se pueden asignar en este contrato',
        );
      }
      const datos = aGuardar(
        clienteId,
        { ...body.datos, nroOperacion: body.datos.nroOperacion || nroOperacion },
        cliente,
        plantilla,
      );
      const marcadas = body.asignar.map((ppu) => ({ ppu, dv: asignables.get(ppu) ?? null }));
      const escritas = body.nuevas.map((n) => ({ ppu: n.ppu, dv: vacioANulo(n.dv) }));
      const tareas =
        marcadas.length === 0
          ? escritas.map((p) => ({ ...p, id: -9 }))
          : [
              ...marcadas.map((p) => ({ ...p, id: -9 })),
              ...escritas.map((p) => ({ ...p, id: -1 })),
            ];
      let creadas = 0;
      for (const t of tareas) {
        await repository.guardar({
          ...datos,
          id: t.id,
          ppu: t.ppu,
          ppuDv: t.dv,
          pdf: `${t.ppu}.pdf`,
        });
        creadas += 1;
      }
      return { creadas };
    },

    /**
     * "Copiar a Reingreso MT": a Reingreso Mera Tenencia with the data of the saved Mera Tenencia
     * (spInsertReingresoMeraTenencia with -1, which updates the one of that plate if it exists).
     */
    async copiarAReingreso(clienteId: number, id: number): Promise<{ ppu: string }> {
      const [fila, cliente] = await Promise.all([
        existente(clienteId, id),
        reingresoMt.cliente(clienteId),
      ]);
      const m = aMeraTenencia(fila, clienteId);
      await reingresoMt.guardar({
        id: -1,
        clienteId,
        ppu: m.ppu,
        nroDocumento: numeroONulo(m.nroDocumento),
        rutPropietario: vacioANulo(m.rutPropietario || (cliente?.rut ?? '')),
        razonSocialPropietario: vacioANulo(m.razonSocialPropietario || (cliente?.nombre ?? '')),
        direccion: cliente?.direccion ?? null,
        numeroDireccion: cliente?.numero ?? null,
        complemento: cliente?.complemento ?? null,
        comuna: cliente?.comuna ?? null,
        ciudad: cliente?.ciudad ?? null,
        tituloMeraTenenciaId: m.tituloMeraTenenciaId ?? -1,
        calidadMeroTenedorId: m.calidadMeroTenedorId ?? -1,
        rutMeroTenedor: vacioANulo(m.rutMeroTenedor),
        razonSocialMeroTenedor: vacioANulo(m.razonSocialMeroTenedor),
        rutSolicitante: vacioANulo(m.rutSolicitante),
        telefonoSolicitante: vacioANulo(m.telefonoSolicitante),
        tipoDocumentoId: m.tipoDocumentoId ?? -1,
        naturalezaDocumentoId: m.naturalezaDocumentoId ?? -1,
        fechaDocumento: vacioANulo(m.fechaDocumento),
        lugarDocumentoId: m.lugarDocumentoId === null ? null : String(m.lugarDocumentoId),
        notarioId: m.notarioId ?? -1,
        tribunal: vacioANulo(m.tribunal),
        anoCausa: numeroONulo(m.anoCausa),
        fechaIngresoRnvm: vacioANulo(m.fechaIngresoRnvm),
        folio: numeroONulo(m.folio),
        estadoId: m.estadoId ?? -1,
        fechaRecepcionBanco: vacioANulo(m.fechaRecepcionBanco),
        observaciones: vacioANulo(m.observaciones),
        pdf: `${m.ppu}.pdf`,
        fechaAnotacion: vacioANulo(m.fechaAnotacion),
        nroOperacion: vacioANulo(m.nroOperacion),
        origen: vacioANulo(m.origen),
        anulaEnvioRegistro: m.anulaEnvioRegistro,
        enviarRegistro: m.enviarRegistro,
        correlativo: numeroONulo(m.correlativo),
        reenviarLimbo: null,
        observacionesLimbo: vacioANulo(m.observacionesLimbo.join(', ')),
        ppuDv: vacioANulo(m.ppuDv),
        anoFiltro: m.anoFiltro,
      });
      return { ppu: m.ppu };
    },

    async nombrePorRut(rut: string): Promise<{ nombre: string }> {
      return { nombre: (await repository.nombrePorRut(rut))?.trim() ?? '' };
    },

    async catalogos() {
      const [listas, estados, observacionesLimbo, tramita, notaria, anotacion] = await Promise.all([
        reingresoMt.catalogos(),
        comun.estados(),
        comun.observacionesLimbo(),
        comun.montos('T'),
        comun.montos('N'),
        comun.montos('M'),
      ]);
      return { ...listas, estados, observacionesLimbo, montos: { tramita, notaria, anotacion } };
    },
  };
}

export type MeraTenenciaService = ReturnType<typeof createMeraTenenciaService>;
