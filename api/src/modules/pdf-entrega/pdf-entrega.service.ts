import { pdfEntrega, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import type { BuscarPdfEntregaQuery } from './pdf-entrega.schemas.js';

export interface ResultadoPdfEntrega {
  /** The name looked for, shown also when the file does not exist. */
  nombre: string;
  enlace: EnlaceArchivo | null;
}

/** PDF Entrega (lstPDFEntrega.asp): the delivery PDF of the active client, if it exists. */
export function createPdfEntregaService(archivos: ArchivosService) {
  return {
    async buscar(
      contexto: ContextoCliente,
      q: BuscarPdfEntregaQuery,
    ): Promise<ResultadoPdfEntrega> {
      const nombre = pdfEntrega(q.producto, q.nroEntrega, q.ano);
      const [enlace] = await archivos.enlaces(contexto, [
        { carpeta: contexto.carpeta, candidatos: [nombre] },
      ]);
      return { nombre, enlace: enlace ?? null };
    },
  };
}

export type PdfEntregaService = ReturnType<typeof createPdfEntregaService>;
