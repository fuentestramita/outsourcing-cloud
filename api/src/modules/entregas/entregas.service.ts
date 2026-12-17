import { AppError, NotFoundError } from '../../shared/errors.js';
import { hoyChile } from '../../shared/excel.js';
import { ppuConDigito } from '../../shared/ppu.js';
import { PRODUCTOS_ENTREGA, type ProductoEntrega } from './entregas.config.js';
import type { EntregaFila, EntregasRepository } from './entregas.repository.js';

/** A row of the delivery sheet, with every column any of the four screens shows. */
export interface ItemEntrega {
  id: number;
  ppu: string;
  nroPlacas: string;
  nroOperacion: string;
  nroFactura: string;
  nroSolicitud: string;
  fechaRecepcion: string;
  tag: boolean;
  solicitudBanco: boolean;
  valorInscripcion: number;
  valorTramita: number;
  valorNotaria: number;
  valorTransferencia: number;
  valorCav: number;
  valorAlzamiento: number;
  valorDespachoCorreo: number;
  valorTag: number;
  observaciones: string;
}

const tx = (v: string | null) => v?.trim() ?? '';
const num = (v: number | null) => (v === null ? '' : String(v));
// chkEmpty(valor, 0) of the ASP.
const valor = (v: number | null) => v ?? 0;

/** Observaciones column as each ASP page fills it. */
function observaciones(producto: ProductoEntrega, f: EntregaFila): string {
  switch (PRODUCTOS_ENTREGA[producto].observacion) {
    case 'tabla':
      return tx(f.Observacion);
    case 'transferencia':
      return valor(f.ValorAlzamientoTransferencia) > 0
        ? 'Transferencia/Alzamiento'
        : 'Transferencia';
    case 'reingreso':
      return 'Reingreso';
  }
}

function aItem(producto: ProductoEntrega, f: EntregaFila): ItemEntrega {
  return {
    id: f.MaestroID,
    ppu: PRODUCTOS_ENTREGA[producto].ppuConDv ? ppuConDigito(tx(f.PPU)) : tx(f.PPU),
    nroPlacas: num(f.NroPlacas),
    nroOperacion: tx(f.NroOperacion),
    nroFactura: num(f.NroFactura),
    nroSolicitud: num(f.NroSolicitud),
    fechaRecepcion: tx(f.FechaRecepcion),
    tag: f.TieneTAG === true,
    solicitudBanco: f.SolicitudBanco === true,
    valorInscripcion: valor(f.ValorInscripcion),
    valorTramita: valor(f.ValorTramita),
    valorNotaria: valor(f.ValorNotaria),
    valorTransferencia: valor(f.ValorTransferencia),
    valorCav: valor(f.ValorCAV),
    valorAlzamiento: valor(f.ValorAlzamientoTransferencia),
    valorDespachoCorreo: valor(f.ValorDespachoCorreo),
    valorTag: valor(f.ValorTAG),
    observaciones: observaciones(producto, f),
  };
}

/** Year of the correlative: the current one, as spDesmarcaListado* (year(getdate())). */
const anoActual = () => Number(hoyChile().slice(0, 4));

export function createEntregasService(repository: EntregasRepository) {
  return {
    /** Pending rows of the active client, with the last correlative of the year. */
    async pendientes(clienteId: number, producto: ProductoEntrega) {
      const [filas, ultimoCorrelativo] = await Promise.all([
        repository.listado(clienteId, producto),
        repository.ultimoCorrelativo(clienteId, producto),
      ]);
      return {
        ano: anoActual(),
        ultimoCorrelativo,
        items: filas.map((f) => aItem(producto, f)),
      };
    },

    /** Marks the rows as delivered with the correlative (desmarcaTieneListado.asp). */
    async entregar(
      clienteId: number,
      producto: ProductoEntrega,
      datos: { ids: readonly number[]; correlativo: number; observaciones: string },
    ) {
      const resultado = await repository.marcar(clienteId, producto, datos);
      if (resultado === 'correlativoInvalido') {
        const ultimo = await repository.ultimoCorrelativo(clienteId, producto);
        throw new AppError(
          `El Correlativo debe ser mayor a ${ultimo}`,
          409,
          'CORRELATIVO_INVALIDO',
          [{ path: 'body.correlativo', message: `El Correlativo debe ser mayor a ${ultimo}` }],
        );
      }
      if (resultado === 'noPendientes') {
        throw new AppError(
          'Algunas filas ya no están pendientes de entrega. Actualice el listado y vuelva a intentar.',
          409,
          'NO_PENDIENTES',
        );
      }
      return { correlativo: datos.correlativo, ano: anoActual() };
    },

    /** A delivery already made, to print its sheet; marks nothing. */
    async entrega(clienteId: number, producto: ProductoEntrega, correlativo: number, ano: number) {
      const filas = await repository.listado(clienteId, producto, { correlativo, ano });
      const [primera] = filas;
      if (!primera) {
        throw new NotFoundError(`No hay una entrega con el correlativo ${correlativo}-${ano}`);
      }
      return {
        correlativo,
        ano,
        fechaEntrega: tx(primera.FechaEntrega),
        observaciones: tx(primera.ObservacionEntrega),
        items: filas.map((f) => aItem(producto, f)),
      };
    },
  };
}

export type EntregasService = ReturnType<typeof createEntregasService>;
