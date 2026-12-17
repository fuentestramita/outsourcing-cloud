import {
  claveArchivo,
  type ArchivoRef,
  type ArchivosClient,
} from '../modules/archivos/archivos.client.js';

/**
 * Fake file server: the files that exist, as "<carpeta>/<nombre>" in lower case. `calls` has the
 * existence queries and `enlaces` the download tokens asked; the token is "token:<key>:<seconds>".
 */
export function fakeArchivos(archivos: string[] = []) {
  const calls: ArchivoRef[][] = [];
  const enlaces: { archivo: ArchivoRef; segundos: number }[] = [];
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
  };
  return { client, calls, enlaces };
}

export type FakeArchivos = ReturnType<typeof fakeArchivos>;
