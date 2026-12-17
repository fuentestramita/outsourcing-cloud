import { AppError, NotFoundError } from '../../shared/errors.js';
import { enlacesCliente, pdfDePlaca, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService } from '../archivos/archivos.service.js';
import type { ComunRepository } from '../formulario-producto/comun.repository.js';
import {
  idsObservaciones,
  materialDelCliente,
  textoNumero,
  vacioANulo,
} from '../formulario-producto/comun.schemas.js';
import type {
  AlzamientoRepository,
  AlzamientoRow,
  GuardarAlzamiento,
} from './alzamiento.repository.js';
import { OBSERVACIONES_ENTREGA, type DatosAlzamiento } from './alzamiento.schemas.js';

export interface Alzamiento {
  /** null = not saved yet (data taken from the Transferencia). */
  id: number | null;
  anoFiltro: number;
  ppu: string;
  ppuDv: string;
  fechaRecepcionBanco: string;
  nroOperacion: string;
  observacionEntregaId: number | null;
  material: string;
  inscripcionOriginal: boolean;
  /** Estado of a Transferencia with the same plate (shown as in the ASP). */
  estadoTransferencia: string;
  fechaIngresoRnvm: string;
  estadoId: number | null;
  comentario: string;
  fechaSolicitudRnvm: string;
  chkRut: boolean;
  chkEc: boolean;
  /** Name of the PDF only (no download yet, CLAUDE.md §10.1). */
  pdf: string;
  nroSolicitudRnvm: string;
  folio: string;
  oficina: string;
  observacionesLimbo: number[];
  /** Amounts written as the lists show them ("0,15"). */
  valorTramita: string;
  valorNotaria: string;
  valorAnotacion: string;
  entregaAlzamiento: boolean;
  oficinaSolicitudMt: string;
  nroSolicitudMt: string;
  fechaSolicitudMt: string;
  anotacionMeraTenencia: boolean;
  anotacionProhibiciones: boolean;
  declaracionJurada: boolean;
  mandatoSeguro: boolean;
  copiaContratoLeasing: boolean;
  escrituraAlzamiento: boolean;
  factura: boolean;
  actaEntregaVoluntaria: boolean;
  ordenJudicial: boolean;
}

export interface BusquedaAlzamiento {
  alzamiento: Alzamiento | null;
  /** The client has no Alzamiento: the data come from its Transferencia (the ASP did the same). */
  desdeTransferencia: boolean;
  productos: string[];
}

/** A float as the ASP list shows it (cstr with a comma): 0.15 → "0,15". */
const textoMonto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
const valorId = (n: number | null) => (n !== null && n > 0 ? n : null);

function aAlzamiento(f: AlzamientoRow): Alzamiento {
  return {
    id: f.DesdeTransferencia ? null : f.MaestroID,
    anoFiltro: f.AnoFiltro ?? -1,
    ppu: f.PPU ?? '',
    ppuDv: f.PPUDV ?? '',
    fechaRecepcionBanco: f.FechaRecepcionBanco ?? '',
    nroOperacion: f.NroOperacion ?? '',
    observacionEntregaId: OBSERVACIONES_ENTREGA.some((o) => o.id === f.ObservacionID)
      ? f.ObservacionID
      : null,
    material: f.Material ?? '',
    inscripcionOriginal: f.TieneInscripcionOriginal ?? false,
    estadoTransferencia: f.EstadoTransferencia ?? '',
    fechaIngresoRnvm: f.FechaIngresoRNVM ?? '',
    estadoId: valorId(f.EstadoRNVMID),
    comentario: f.Comentario ?? '',
    fechaSolicitudRnvm: f.FechaSolicitudRNVM ?? '',
    chkRut: f.chkRut ?? false,
    chkEc: f.chkEC ?? false,
    pdf: f.URLPDF ?? '',
    nroSolicitudRnvm: textoNumero(f.NroSolicitudRNVM),
    folio: textoNumero(f.Folio),
    oficina: f.Oficina ?? '',
    observacionesLimbo: idsObservaciones(f.ObservacionesLimbo),
    valorTramita: textoMonto(f.ValorTramita),
    valorNotaria: textoMonto(f.ValorNotaria),
    valorAnotacion: textoMonto(f.ValorAlzamiento),
    entregaAlzamiento: f.EntregaAlzamiento ?? false,
    oficinaSolicitudMt: f.OficinaSolicitudMT ?? '',
    nroSolicitudMt: textoNumero(f.NroSolicitudMT),
    fechaSolicitudMt: f.FechaSolicitudMT ?? '',
    anotacionMeraTenencia: f.AnotacionMeraTenencia ?? false,
    anotacionProhibiciones: f.AnotacionProhibiciones ?? false,
    declaracionJurada: f.DeclaracionJurada ?? false,
    mandatoSeguro: f.MandatoCiaSeguro ?? false,
    copiaContratoLeasing: f.CopiaContratoLeasing ?? false,
    escrituraAlzamiento: f.EscrituraAlzamiento ?? false,
    factura: f.Factura ?? false,
    actaEntregaVoluntaria: f.ActaEntreagaVoluntaria ?? false,
    ordenJudicial: f.OrdenJudicial ?? false,
  };
}

export function createAlzamientoService(
  repository: AlzamientoRepository,
  comun: ComunRepository,
  archivos: ArchivosService,
) {
  /** The saved Alzamiento of the client (not the data of the Transferencia). */
  const guardado = async (clienteId: number, ppu: string): Promise<AlzamientoRow | null> => {
    const fila = await repository.datos(clienteId, ppu);
    return fila && !fila.DesdeTransferencia ? fila : null;
  };

  const existente = async (clienteId: number, ppu: string): Promise<AlzamientoRow> => {
    const fila = await guardado(clienteId, ppu);
    if (!fila) throw new NotFoundError('No existe un Alzamiento con esa patente');
    return fila;
  };

  const ppuOcupada = (ppu: string) =>
    new AppError(`La patente ${ppu} ya tiene un Alzamiento`, 409, 'PPU_EXISTE', [
      { path: 'ppu', message: 'PPU ya Existe' },
    ]);

  const guardar = async (clienteId: number, id: number, d: DatosAlzamiento) => {
    const datos: GuardarAlzamiento = {
      id,
      clienteId,
      ppu: d.ppu,
      nroOperacion: vacioANulo(d.nroOperacion),
      material: vacioANulo(materialDelCliente(clienteId, d.material)),
      nroSolicitudRnvm: d.nroSolicitudRnvm,
      fechaSolicitudRnvm: vacioANulo(d.fechaSolicitudRnvm),
      oficina: vacioANulo(d.oficina),
      estadoId: d.estadoId ?? -1,
      observacionEntregaId: d.observacionEntregaId ?? -1,
      comentario: vacioANulo(d.comentario),
      // As the ASP: the PDF is always named after the plate.
      pdf: `${d.ppu}.pdf`,
      entregaAlzamiento: d.entregaAlzamiento,
      inscripcionOriginal: d.inscripcionOriginal,
      anotacionMeraTenencia: d.anotacionMeraTenencia,
      anotacionProhibiciones: d.anotacionProhibiciones,
      declaracionJurada: d.declaracionJurada,
      mandatoSeguro: d.mandatoSeguro,
      copiaContratoLeasing: d.copiaContratoLeasing,
      fechaRecepcionBanco: vacioANulo(d.fechaRecepcionBanco),
      fechaIngresoRnvm: vacioANulo(d.fechaIngresoRnvm),
      observacionesLimbo: vacioANulo(d.observacionesLimbo.join(', ')),
      folio: d.folio,
      escrituraAlzamiento: d.escrituraAlzamiento,
      factura: d.factura,
      actaEntregaVoluntaria: d.actaEntregaVoluntaria,
      ordenJudicial: d.ordenJudicial,
      valorNotaria: d.valorNotaria,
      valorTramita: d.valorTramita,
      valorAnotacion: d.valorAnotacion,
      ppuDv: vacioANulo(d.ppuDv),
      oficinaSolicitudMt: vacioANulo(d.oficinaSolicitudMt),
      nroSolicitudMt: d.nroSolicitudMt,
      fechaSolicitudMt: vacioANulo(d.fechaSolicitudMt),
      chkRut: d.chkRut,
      chkEc: d.chkEc,
      anoFiltro: d.anoFiltro,
    };
    await repository.guardar(datos);
    const leido = await guardado(clienteId, d.ppu);
    if (!leido) throw new Error('spInsertAlzamiento did not leave the Alzamiento readable');
    return aAlzamiento(leido);
  };

  return {
    async buscar(clienteId: number, ppu: string): Promise<BusquedaAlzamiento> {
      const [fila, productos] = await Promise.all([
        repository.datos(clienteId, ppu),
        comun.productosPpu(ppu),
      ]);
      return {
        alzamiento: fila ? aAlzamiento(fila) : null,
        desdeTransferencia: fila?.DesdeTransferencia ?? false,
        productos,
      };
    },

    /** New Alzamiento; 409 if the client already has one with that plate ("PPU ya Existe"). */
    async crear(clienteId: number, d: DatosAlzamiento): Promise<Alzamiento> {
      if (await guardado(clienteId, d.ppu)) throw ppuOcupada(d.ppu);
      return guardar(clienteId, -1, d);
    },

    async modificar(clienteId: number, ppu: string, d: DatosAlzamiento): Promise<Alzamiento> {
      const anterior = await existente(clienteId, ppu);
      if (d.ppu !== ppu && (await guardado(clienteId, d.ppu))) throw ppuOcupada(d.ppu);
      return guardar(clienteId, anterior.MaestroID, d);
    },

    /** The PDF of the Alzamiento, as frmAlzamiento.asp looks it up: "A<ppu>.pdf", else "<ppu>.pdf". */
    async archivos(contexto: ContextoCliente, ppu: string) {
      const { PPU } = await existente(contexto.clienteId, ppu);
      return enlacesCliente(archivos, contexto, { pdf: pdfDePlaca('A', PPU ?? ppu) });
    },

    async eliminar(clienteId: number, ppu: string): Promise<number> {
      const { MaestroID } = await existente(clienteId, ppu);
      await comun.eliminar(clienteId, MaestroID);
      return MaestroID;
    },

    async catalogos() {
      const [estados, observacionesLimbo, tramita, notaria, anotacion] = await Promise.all([
        comun.estados(),
        comun.observacionesLimbo(),
        comun.montos('T'),
        comun.montos('N'),
        comun.montos('M'),
      ]);
      return {
        estados,
        observacionesLimbo,
        observacionesEntrega: OBSERVACIONES_ENTREGA,
        montos: { tramita, notaria, anotacion },
      };
    },
  };
}

export type AlzamientoService = ReturnType<typeof createAlzamientoService>;
