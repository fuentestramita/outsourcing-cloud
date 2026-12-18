import type { Response } from 'express';
import { enviarExcel } from '../../shared/excel.js';
import { NotFoundError } from '../../shared/errors.js';
import type { ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, Descarga } from '../archivos/archivos.service.js';
import { columnasDvd, nombreBase } from './genera-dvd.columnas.js';
import type { FilaDvd, GeneraDvdRepository } from './genera-dvd.repository.js';
import type { FiltrosDvd } from './genera-dvd.schemas.js';

export interface ResultadoZip {
  /** Records of the listing. */
  registros: number;
  /** PDFs found for them, the ones that go in the ZIP ("Se copiaron N" in the ASP). */
  archivos: number;
  /** Where the browser downloads the ZIP; null when there is no PDF. */
  descarga: Descarga | null;
}

/** PDF of a record, as lstGeneraDVD.asp copied it: "<producto><PPU>.pdf". */
const nombrePdf = (producto: string, fila: FilaDvd): string | null => {
  const placa = typeof fila.PPU === 'string' ? fila.PPU.trim() : '';
  return placa ? `${producto}${placa}.pdf` : null;
};

/**
 * Genera DVD (lstGeneraDVD.asp). The ASP wrote an Excel of the listing and copied each record's
 * PDF to a folder of the web server, to burn a DVD. Here the Excel is generated in memory and the
 * PDFs go in a ZIP that api-file streams straight to the browser (user decision, 2026-12-18).
 */
export function createGeneraDvdService(repository: GeneraDvdRepository, archivos: ArchivosService) {
  async function registros(clienteId: number, filtros: FiltrosDvd): Promise<FilaDvd[]> {
    const filas = await repository.lista(clienteId, filtros);
    if (filas.length === 0) throw new NotFoundError('No hay registros con estos filtros.');
    return filas;
  }

  return {
    async excel(res: Response, clienteId: number, filtros: FiltrosDvd): Promise<void> {
      const filas = await registros(clienteId, filtros);
      const base = nombreBase(filtros.producto, filtros.mes, filtros.ano);
      await enviarExcel(res, `${base}.xlsx`, 'Listado', columnasDvd(filtros.producto), filas);
    },

    async zip(contexto: ContextoCliente, filtros: FiltrosDvd): Promise<ResultadoZip> {
      const filas = await registros(contexto.clienteId, filtros);
      const nombres = filas
        .map((fila) => nombrePdf(filtros.producto, fila))
        .filter((nombre): nombre is string => nombre !== null);
      const base = nombreBase(filtros.producto, filtros.mes, filtros.ano);
      const lote = await archivos.lote(contexto.carpeta, nombres, `PDF_${base}.zip`);
      return { registros: filas.length, ...lote };
    },
  };
}

export type GeneraDvdService = ReturnType<typeof createGeneraDvdService>;
