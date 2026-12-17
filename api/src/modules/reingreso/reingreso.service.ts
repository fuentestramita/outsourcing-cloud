import { AppError, NotFoundError } from '../../shared/errors.js';
import { enlacesCliente, pdfDePlaca, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import { fechaDeDate } from '../../shared/fecha.js';
import type {
  GuardarReingreso,
  RechazoRow,
  ReingresoRepository,
  ReingresoRow,
} from './reingreso.repository.js';
import type { DatosReingreso } from './reingreso.schemas.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import {
  idsObservaciones,
  materialDelCliente,
  textoNumero,
  vacioANulo,
} from '../formulario-producto/comun.schemas.js';

export interface Reingreso {
  id: number;
  ppu: string;
  ppuDv: string;
  nroOperacion: string;
  nroSolicitudRnvm: string;
  entregaListado: boolean;
  fechaSolicitudRnvm: string;
  chkRut: boolean;
  chkEc: boolean;
  material: string;
  oficina: string;
  fechaRecepcionBanco: string;
  estadoId: number | null;
  avisoCav: boolean;
  correlativoEntrega: string;
  folio: string;
  observacionesLimbo: number[];
  causaRechazo: string;
  solicitudBanco: boolean;
  fechaSolicitudBanco: string;
  documentosSolicitados: string;
  /** Name of the PDF only (no download yet, CLAUDE.md §10.1). */
  pdf: string;
  anoFiltro: number;
  rechazos: { nroSolicitud: string; fecha: string; oficina: string }[];
}

export interface BusquedaReingreso {
  reingreso: Reingreso | null;
  /** "Esta PPU Tiene los siguientes productos Ingresados" (any client, as the ASP). */
  productos: string[];
}

function aReingreso(f: ReingresoRow, rechazos: RechazoRow[]): Reingreso {
  return {
    id: f.MaestroID,
    ppu: f.PPU ?? '',
    ppuDv: f.PPUDV ?? '',
    nroOperacion: f.NroOperacion ?? '',
    nroSolicitudRnvm: textoNumero(f.NroSolicitudRNVM),
    entregaListado: f.TieneListadoR ?? false,
    fechaSolicitudRnvm: f.FechaIngresoRNVM ?? '',
    chkRut: f.chkRut ?? false,
    chkEc: f.chkEC ?? false,
    material: f.Material ?? '',
    oficina: f.Oficina ?? '',
    fechaRecepcionBanco: fechaDeDate(f.FechaRecepcionBanco),
    estadoId: f.EstadoRNVMID !== null && f.EstadoRNVMID > 0 ? f.EstadoRNVMID : null,
    avisoCav: f.IndicarAlerta ?? false,
    correlativoEntrega: textoNumero(f.CorrelativoEntrega),
    folio: textoNumero(f.Folio),
    observacionesLimbo: idsObservaciones(f.ObservacionesLimbo),
    causaRechazo: f.CausaRechazo ?? '',
    solicitudBanco: f.SolicitudBanco ?? false,
    fechaSolicitudBanco: f.FechaSolicitudBanco ?? '',
    documentosSolicitados: f.DocumentoSolicitados ?? '',
    pdf: f.UrlPDF ?? '',
    anoFiltro: f.AnoFiltro ?? -1,
    rechazos: rechazos.map((r) => ({
      nroSolicitud: textoNumero(r.NroSolicitud),
      fecha: fechaDeDate(r.Fecha),
      oficina: r.Observaciones ?? '',
    })),
  };
}

export function createReingresoService(
  repository: ReingresoRepository,
  comun: ComunRepository,
  archivos: ArchivosService,
) {
  const leer = async (clienteId: number, ppu: string): Promise<Reingreso | null> => {
    const fila = await repository.datos(clienteId, ppu);
    return fila ? aReingreso(fila, await repository.rechazos(fila.MaestroID)) : null;
  };

  const existente = async (clienteId: number, ppu: string): Promise<ReingresoRow> => {
    const fila = await repository.datos(clienteId, ppu);
    if (!fila) throw new NotFoundError('No existe un Reingreso con esa patente');
    return fila;
  };

  const ppuOcupada = (ppu: string) =>
    new AppError(`La patente ${ppu} ya tiene un Reingreso`, 409, 'PPU_EXISTE', [
      { path: 'ppu', message: 'PPU ya Existe' },
    ]);

  /**
   * Fields the screen does not show keep their stored value: the ASP sent "Reenviar Limbo" empty
   * and "Oficina Rechazo" blank (its field is commented out) and erased them on every save.
   */
  const guardar = async (
    clienteId: number,
    id: number,
    d: DatosReingreso,
    anterior: ReingresoRow | null,
  ): Promise<Reingreso> => {
    const datos: GuardarReingreso = {
      id,
      clienteId,
      ppu: d.ppu,
      nroOperacion: d.nroOperacion,
      nroSolicitudRnvm: d.nroSolicitudRnvm,
      oficina: d.oficina,
      material: materialDelCliente(clienteId, d.material),
      fechaSolicitudRnvm: vacioANulo(d.fechaSolicitudRnvm),
      estadoId: d.estadoId ?? -1,
      oficinaRechazo: anterior?.OficinaRechazo ?? '',
      causaRechazo: d.causaRechazo,
      solicitudBanco: d.solicitudBanco,
      fechaSolicitudBanco: vacioANulo(d.fechaSolicitudBanco),
      documentosSolicitados: d.documentosSolicitados,
      entregaListado: d.entregaListado,
      avisoCav: d.avisoCav,
      // As the ASP: the PDF is always named after the plate.
      pdf: `${d.ppu}.pdf`,
      correlativoEntrega: d.correlativoEntrega,
      reenviarLimbo: anterior?.ReenviarLimbo ?? null,
      observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
      folio: d.folio,
      fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
      ppuDv: vacioANulo(d.ppuDv),
      chkRut: d.chkRut,
      chkEc: d.chkEc,
      anoFiltro: d.anoFiltro,
    };
    const guardado = await repository.guardar(datos);
    await repository.guardarRechazos(
      guardado,
      d.rechazos.map((r) => ({
        nroSolicitud: r.nroSolicitud,
        fecha: vacioANulo(r.fecha),
        oficina: r.oficina,
      })),
    );
    const leido = await leer(clienteId, d.ppu);
    if (!leido) throw new Error('spInsertReingreso did not leave the Reingreso readable');
    return leido;
  };

  return {
    async buscar(clienteId: number, ppu: string): Promise<BusquedaReingreso> {
      const [reingreso, productos] = await Promise.all([
        leer(clienteId, ppu),
        comun.productosPpu(ppu),
      ]);
      return { reingreso, productos };
    },

    /**
     * New Reingreso. If the client already has one with that plate, 409 (the ASP meant to warn
     * "PPU ya Existe"). spInsertReingreso looks the plate up in every client: decided by the user.
     */
    async crear(clienteId: number, d: DatosReingreso): Promise<Reingreso> {
      if (await repository.datos(clienteId, d.ppu)) throw ppuOcupada(d.ppu);
      return guardar(clienteId, -1, d, null);
    },

    async modificar(clienteId: number, ppu: string, d: DatosReingreso): Promise<Reingreso> {
      const anterior = await existente(clienteId, ppu);
      if (d.ppu !== ppu && (await repository.datos(clienteId, d.ppu))) throw ppuOcupada(d.ppu);
      return guardar(clienteId, anterior.MaestroID, d, anterior);
    },

    /** The PDF of the Reingreso, as frmReingreso.asp looks it up: "R<ppu>.pdf", else "<ppu>.pdf". */
    async archivos(contexto: ContextoCliente, ppu: string) {
      const { PPU } = await existente(contexto.clienteId, ppu);
      return enlacesCliente(archivos, contexto, { pdf: pdfDePlaca('R', PPU ?? ppu) });
    },

    async eliminar(clienteId: number, ppu: string): Promise<number> {
      const { MaestroID } = await existente(clienteId, ppu);
      await comun.eliminar(clienteId, MaestroID);
      return MaestroID;
    },

    async catalogos() {
      const [estados, observacionesLimbo] = await Promise.all([
        comun.estados(),
        comun.observacionesLimbo(),
      ]);
      return { estados, observacionesLimbo };
    },
  };
}

export type ReingresoService = ReturnType<typeof createReingresoService>;
