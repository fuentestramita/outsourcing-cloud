import {
  claveArchivo,
  type ArchivoRef,
  type ArchivosClient,
  type LoteZip,
} from '../modules/archivos/archivos.client.js';

/**
 * Fake file server: the files that exist, as "<carpeta>/<nombre>" in lower case. `calls` has the
 * existence queries, `enlaces` the download tokens asked (the token is "token:<key>:<seconds>")
 * and `lotes` the ZIP tokens asked (the token is "zip:<nombreZip>:<files>").
 */
export function fakeArchivos(archivos: string[] = []) {
  const calls: ArchivoRef[][] = [];
  const enlaces: { archivo: ArchivoRef; segundos: number }[] = [];
  const lotes: { lote: LoteZip; segundos: number }[] = [];
  const client: ArchivosClient = {
    existen: (pedidos) => {
      calls.push(pedidos);
      return Promise.resolve(
        new Set(pedidos.map(claveArchivo).filter((clave) => archivos.includes(clave))),
      );
    },
    enlace: (archivo, segundos) => {
      enlaces.push({ archivo, segundos });
      const clave = claveArchivo(archivo);
      return Promise.resolve(
        archivos.includes(clave) ? `token:${clave}:${String(segundos)}` : null,
      );
    },
    enlaceZip: (lote, segundos) => {
      lotes.push({ lote, segundos });
      return Promise.resolve(`zip:${lote.nombreZip}:${String(lote.nombres.length)}`);
    },
  };
  return { client, calls, enlaces, lotes };
}

export type FakeArchivos = ReturnType<typeof fakeArchivos>;
