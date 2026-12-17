import { AppError, NotFoundError } from '../../shared/errors.js';
import { hoyChile } from '../../shared/excel.js';
import { ppuConDigito } from '../../shared/ppu.js';
import type { ArchivoRegistroRepository, PendienteFila } from './archivo-registro.repository.js';
import { archivoRegistro, codificarAnsi, rellenoIzquierda, texto } from './linea.js';

/** Row of the selection table, with the values as lstArchivoEnviar.asp shows them. */
export interface Pendiente {
  id: number;
  enviado: boolean;
  ppu: string;
  rutPropietarioActual: string;
  tituloMeraTenencia: string;
  calidadMeraTenencia: string;
  rutMeroTenedor: string;
  tipoDocumento: string;
  naturalezaDocumento: string;
  nroDocumento: string;
  fechaDocumento: string;
  lugarDocumento: string;
  autorizanteDocumento: string;
  tribunal: string;
  anoCausa: string;
}

export interface Archivo {
  nombre: string;
  contenido: Buffer;
}

const aPendiente = (f: PendienteFila): Pendiente => ({
  id: f.MaestroID,
  enviado: f.EnviadoRegistro,
  ppu: ppuConDigito(f.PPU),
  rutPropietarioActual: texto(f.RutPropietarioActual),
  tituloMeraTenencia: rellenoIzquierda(f.TituloMeraTenenciaID, '0', 2),
  calidadMeraTenencia: rellenoIzquierda(f.CalidadMeraTenenciaID, '0', 2),
  rutMeroTenedor: texto(f.RutMeroTenedor),
  tipoDocumento: texto(f.TipoDocumentoID),
  naturalezaDocumento: texto(f.NaturalezaDocumentoID),
  nroDocumento: texto(f.NroDocumento),
  fechaDocumento: texto(f.FechaDocumento),
  lugarDocumento: texto(f.LugarDocumento).toUpperCase(),
  autorizanteDocumento: texto(f.AutorizanteDocumento).toUpperCase(),
  tribunal: texto(f.Tribunal).toUpperCase(),
  anoCausa: rellenoIzquierda(f.AnoCausa, '0', 4),
});

/** Registro<ClienteID><aaaammdd>.txt, the name ArchivoRegistro.asp used. */
const nombreArchivo = (clienteId: number, fecha: string) => `Registro${clienteId}${fecha}.txt`;

export function createArchivoRegistroService(repository: ArchivoRegistroRepository) {
  return {
    async pendientes(clienteId: number) {
      const [filas, ultimoCorrelativo] = await Promise.all([
        repository.pendientes(clienteId),
        repository.ultimoCorrelativo(clienteId),
      ]);
      return { ultimoCorrelativo, items: filas.map(aPendiente) };
    },

    /** The Mera Tenencia of a send already done, to look at them before downloading again. */
    async envioListado(clienteId: number, correlativo: number, ano: number) {
      const [filas, ultimoCorrelativo] = await Promise.all([
        repository.envio(clienteId, correlativo, ano),
        repository.ultimoCorrelativo(clienteId),
      ]);
      return {
        ultimoCorrelativo,
        items: filas.map((f) => aPendiente({ ...f, EnviadoRegistro: true })),
      };
    },

    /** Preview of the file; marks nothing. */
    async vistaPrevia(clienteId: number, ids: readonly number[]) {
      const filas = await repository.vistaPrevia(clienteId, ids);
      return { lineas: filas.length, texto: archivoRegistro(filas) };
    },

    /** Marks the Mera Tenencia as sent with the correlative and returns the file. */
    async generar(
      clienteId: number,
      ids: readonly number[],
      correlativo: number,
    ): Promise<Archivo> {
      const resultado = await repository.generar(clienteId, ids, correlativo);
      if (resultado.estado === 'correlativoInvalido') {
        const ultimo = await repository.ultimoCorrelativo(clienteId);
        throw new AppError(
          `El Nro Correlativo debe ser mayor a ${ultimo}`,
          409,
          'CORRELATIVO_INVALIDO',
        );
      }
      if (resultado.estado === 'sinTramites') {
        throw new NotFoundError('Ninguno de los trámites elegidos está disponible para enviar');
      }
      return {
        nombre: nombreArchivo(clienteId, hoyChile()),
        contenido: codificarAnsi(archivoRegistro(resultado.filas)),
      };
    },

    /** The file of a send already done, rebuilt from the database; marks nothing. */
    async envio(clienteId: number, correlativo: number, ano: number): Promise<Archivo> {
      const filas = await repository.envio(clienteId, correlativo, ano);
      if (filas.length === 0) {
        throw new NotFoundError(`No hay un envío con el correlativo ${correlativo} en ${ano}`);
      }
      const fecha = filas.map((f) => f.FechaEntrega ?? '').reduce((a, b) => (b > a ? b : a), '');
      return {
        nombre: nombreArchivo(clienteId, fecha || hoyChile()),
        contenido: codificarAnsi(archivoRegistro(filas)),
      };
    },
  };
}

export type ArchivoRegistroService = ReturnType<typeof createArchivoRegistroService>;
