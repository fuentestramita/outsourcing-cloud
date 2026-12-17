import { AppError, NotFoundError } from '../../shared/errors.js';
import { enlacesCliente, pdfDePlaca, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import { idsObservaciones, textoNumero, vacioANulo } from '../formulario-producto/comun.schemas.js';
import type {
  DatosCliente,
  GuardarReingresoMeraTenencia,
  ReingresoMeraTenenciaRepository,
  ReingresoMeraTenenciaRow,
} from './reingreso-mera-tenencia.repository.js';
import type { DatosReingresoMeraTenencia } from './reingreso-mera-tenencia.schemas.js';

export interface ReingresoMeraTenencia {
  /** null = not saved yet (data taken from the Transferencia). */
  id: number | null;
  anoFiltro: number;
  nroOperacion: string;
  ppu: string;
  ppuDv: string;
  origen: string;
  rutPropietario: string;
  razonSocialPropietario: string;
  tituloMeraTenenciaId: number | null;
  calidadMeroTenedorId: number | null;
  rutMeroTenedor: string;
  rutSolicitante: string;
  telefonoSolicitante: string;
  tipoDocumentoId: number | null;
  naturalezaDocumentoId: number | null;
  nroDocumento: string;
  fechaDocumento: string;
  lugarDocumentoId: number | null;
  notarioId: number | null;
  /** Read-only in the ASP: shown and kept as stored. */
  tribunal: string;
  anoCausa: string;
  fechaIngresoRnvm: string;
  folio: string;
  estadoId: number | null;
  anulaEnvioRegistro: boolean;
  fechaAnotacion: string;
  fechaRecepcionBanco: string;
  observaciones: string;
  /** Name of the PDF only (no download yet, CLAUDE.md §10.1). */
  pdf: string;
  correlativo: string;
  fechaDigitado: string;
  observacionesLimbo: number[];
  enviarRegistro: boolean;
}

export interface BusquedaReingresoMeraTenencia {
  reingreso: ReingresoMeraTenencia | null;
  /** The client has no Reingreso MT: the data come from its Transferencia (the ASP did the same). */
  desdeTransferencia: boolean;
  productos: string[];
}

const valorId = (n: number | null) => (n !== null && n > 0 ? n : null);

function aReingreso(f: ReingresoMeraTenenciaRow, cliente: DatosCliente | null) {
  return {
    id: f.DesdeTransferencia ? null : f.MaestroID,
    anoFiltro: f.AnoFiltro ?? -1,
    nroOperacion: f.NroOperacion ?? '',
    ppu: f.PPU ?? '',
    ppuDv: f.PPUDV ?? '',
    origen: f.Origen ?? '',
    rutPropietario: f.RutPropietarioActual ?? '',
    // As the ASP: an empty name shows the name of the client.
    razonSocialPropietario:
      vacioANulo(f.NombreRazonSocialPropietarioActual ?? '') ?? cliente?.nombre ?? '',
    tituloMeraTenenciaId: valorId(f.TituloMeraTenenciaID),
    calidadMeroTenedorId: valorId(f.CalidadMeraTenenciaID),
    rutMeroTenedor: f.RutMeroTenedor ?? '',
    rutSolicitante: f.RutSolicitante ?? '',
    telefonoSolicitante: f.TelefonoSolicitante ?? '',
    tipoDocumentoId: valorId(f.TipoDocumentoID),
    naturalezaDocumentoId: valorId(f.NaturalezaDocumentoID),
    nroDocumento: textoNumero(f.NroDocumento),
    fechaDocumento: f.FechaDocumento ?? '',
    lugarDocumentoId: valorId(f.LugarDocumentoID),
    notarioId: valorId(f.AutorizanteDocumentoID),
    tribunal: f.Tribunal ?? '',
    anoCausa: textoNumero(f.AnoCausa),
    fechaIngresoRnvm: f.FechaIngresoRNVM ?? '',
    folio: textoNumero(f.Folio),
    estadoId: valorId(f.EstadoRNVMID),
    anulaEnvioRegistro: f.EnviadoRegistro ?? false,
    fechaAnotacion: f.FechaAnotacion ?? '',
    fechaRecepcionBanco: f.FechaRecepcionBanco ?? '',
    observaciones: f.Comentario ?? '',
    pdf: f.URLPdf ?? '',
    correlativo: textoNumero(f.CorrelativoEntrega),
    fechaDigitado: f.FechaDigitado ?? '',
    observacionesLimbo: idsObservaciones(f.ObservacionesLimbo),
    enviarRegistro: f.EnviarRegistro ?? false,
  } satisfies ReingresoMeraTenencia;
}

export function createReingresoMeraTenenciaService(
  repository: ReingresoMeraTenenciaRepository,
  comun: ComunRepository,
  archivos: ArchivosService,
) {
  /** The saved Reingreso MT of the client (not the data of the Transferencia). */
  const guardado = async (clienteId: number, ppu: string) => {
    const fila = await repository.datos(clienteId, ppu);
    return fila && !fila.DesdeTransferencia ? fila : null;
  };

  const existente = async (clienteId: number, ppu: string) => {
    const fila = await guardado(clienteId, ppu);
    if (!fila) throw new NotFoundError('No existe un Reingreso Mera Tenencia con esa patente');
    return fila;
  };

  const ppuOcupada = (ppu: string) =>
    new AppError(`La patente ${ppu} ya tiene un Reingreso Mera Tenencia`, 409, 'PPU_EXISTE', [
      { path: 'ppu', message: 'PPU ya Existe' },
    ]);

  /**
   * As the ASP: the address of the "propietario actual" (its fields are commented out) and an
   * empty RUT or name are the client's. Fields the screen does not show or does not let edit
   * (Tribunal, Año Causa, Reenviar Limbo, name of the mero tenedor) keep their stored value; the
   * ASP sent the hidden ones empty and erased them on every save.
   */
  const guardar = async (
    clienteId: number,
    id: number,
    d: DatosReingresoMeraTenencia,
    anterior: ReingresoMeraTenenciaRow | null,
  ) => {
    const cliente = await repository.cliente(clienteId);
    const datos: GuardarReingresoMeraTenencia = {
      id,
      clienteId,
      ppu: d.ppu,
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
      razonSocialMeroTenedor: anterior?.NombreRazonSocialMeroTenedor ?? null,
      rutSolicitante: vacioANulo(d.rutSolicitante),
      telefonoSolicitante: vacioANulo(d.telefonoSolicitante),
      tipoDocumentoId: d.tipoDocumentoId ?? -1,
      naturalezaDocumentoId: d.naturalezaDocumentoId ?? -1,
      fechaDocumento: vacioANulo(d.fechaDocumento),
      lugarDocumentoId: d.lugarDocumentoId === null ? null : String(d.lugarDocumentoId),
      notarioId: d.notarioId ?? -1,
      tribunal: anterior?.Tribunal ?? null,
      anoCausa: anterior?.AnoCausa ?? null,
      fechaIngresoRnvm: vacioANulo(d.fechaIngresoRnvm),
      folio: d.folio,
      estadoId: d.estadoId ?? -1,
      fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
      observaciones: vacioANulo(d.observaciones),
      // As the ASP: the PDF is always named after the plate.
      pdf: `${d.ppu}.pdf`,
      fechaAnotacion: vacioANulo(d.fechaAnotacion),
      nroOperacion: vacioANulo(d.nroOperacion),
      origen: vacioANulo(d.origen),
      anulaEnvioRegistro: d.anulaEnvioRegistro,
      enviarRegistro: d.enviarRegistro,
      correlativo: d.correlativo,
      reenviarLimbo: anterior?.ReenviarLimbo ?? null,
      observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
      ppuDv: vacioANulo(d.ppuDv),
      anoFiltro: d.anoFiltro,
    };
    await repository.guardar(datos);
    const leido = await guardado(clienteId, d.ppu);
    if (!leido) throw new Error('spInsertReingresoMeraTenencia did not leave the row readable');
    return aReingreso(leido, cliente);
  };

  return {
    async buscar(clienteId: number, ppu: string): Promise<BusquedaReingresoMeraTenencia> {
      const [fila, productos, cliente] = await Promise.all([
        repository.datos(clienteId, ppu),
        comun.productosPpu(ppu),
        repository.cliente(clienteId),
      ]);
      return {
        reingreso: fila ? aReingreso(fila, cliente) : null,
        desdeTransferencia: fila?.DesdeTransferencia ?? false,
        productos,
      };
    },

    /**
     * New Reingreso MT; 409 if the client already has one with that plate ("PPU ya Existe").
     * spInsertReingresoMeraTenencia looks the plate up in every client, as spInsertReingreso:
     * kept as it is (decided by the user for Reingreso).
     */
    async crear(clienteId: number, d: DatosReingresoMeraTenencia) {
      if (await guardado(clienteId, d.ppu)) throw ppuOcupada(d.ppu);
      return guardar(clienteId, -1, d, null);
    },

    async modificar(clienteId: number, ppu: string, d: DatosReingresoMeraTenencia) {
      const anterior = await existente(clienteId, ppu);
      if (d.ppu !== ppu && (await guardado(clienteId, d.ppu))) throw ppuOcupada(d.ppu);
      return guardar(clienteId, anterior.MaestroID, d, anterior);
    },

    /** The PDF, as frmReingresoMeraTenencia.asp looks it up: "D<ppu>.pdf", else "<ppu>.pdf". */
    async archivos(contexto: ContextoCliente, ppu: string) {
      const { PPU } = await existente(contexto.clienteId, ppu);
      return enlacesCliente(archivos, contexto, { pdf: pdfDePlaca('D', PPU ?? ppu) });
    },

    async eliminar(clienteId: number, ppu: string): Promise<number> {
      const { MaestroID } = await existente(clienteId, ppu);
      await comun.eliminar(clienteId, MaestroID);
      return MaestroID;
    },

    async catalogos() {
      const [listas, estados, observacionesLimbo] = await Promise.all([
        repository.catalogos(),
        comun.estados(),
        comun.observacionesLimbo(),
      ]);
      return { ...listas, estados, observacionesLimbo };
    },
  };
}

export type ReingresoMeraTenenciaService = ReturnType<typeof createReingresoMeraTenenciaService>;
