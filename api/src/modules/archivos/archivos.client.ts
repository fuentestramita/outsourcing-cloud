import { z } from 'zod';
import type { Env } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';
import type { Logger } from '../../shared/logger.js';

/**
 * Client of the v2 endpoints of api-file, the service on the file server (D:\PDFS). This API asks
 * which files exist and, for a download, a token that api-file issues with its own clock; the
 * browser then posts the token to api-file (POST pdf) and gets the file straight from it.
 */

/** A PDF in a folder of the file server: D:\PDFS\<carpeta>\<nombre>. */
export interface ArchivoRef {
  /** Client name as stored in the database (Clientes.Cliente) or "DOCUMENTOS BANCO". */
  carpeta: string;
  /** File name with its extension, e.g. "RBCDF12.pdf". */
  nombre: string;
}

export interface ArchivosClient {
  /** The files that exist, as keys of `claveArchivo`. */
  existen(archivos: ArchivoRef[]): Promise<Set<string>>;
  /** Download token for one file, valid `segundos`; null when the file does not exist. */
  enlace(archivo: ArchivoRef, segundos: number): Promise<string | null>;
  /**
   * Download token for a ZIP of files of one folder (`nombres` already checked with `existen`),
   * valid `segundos`; the browser posts it to api-file (POST zip).
   */
  enlaceZip(lote: LoteZip, segundos: number): Promise<string>;
}

export interface LoteZip {
  carpeta: string;
  nombres: string[];
  /** Name of the downloaded file: letters, digits, "_" and "-", ending in ".zip". */
  nombreZip: string;
}

/** Most files per ZIP; api-file accepts up to 5000. */
export const MAXIMO_ARCHIVOS_ZIP = 5000;

export const nombreZipValido = (nombre: string): boolean =>
  /^[A-Za-z0-9_-]{1,100}\.zip$/.test(nombre);

export type FileApiConfig = Pick<Env, 'FILE_API_URL' | 'FILE_API_KEY' | 'FILE_API_TIMEOUT_MS'>;

/** Most files per call; api-file accepts up to 500. */
const LOTE = 500;

// Same rule as api-file (RutaSegura.cs): letters, digits, spaces, "_", "-" and ".", one level.
const segmento = /^[\p{L}\p{N} _.-]{1,128}$/u;

function esSegmentoValido(valor: string): boolean {
  return (
    segmento.test(valor) &&
    !valor.includes('..') &&
    !valor.startsWith('.') &&
    !valor.endsWith('.') &&
    valor.trim() === valor
  );
}

export function esArchivoValido({ carpeta, nombre }: ArchivoRef): boolean {
  return (
    esSegmentoValido(carpeta) &&
    esSegmentoValido(nombre) &&
    nombre.length > 4 &&
    nombre.toLowerCase().endsWith('.pdf')
  );
}

/** Key of a file in the result of `existen`. The file server ignores case, as Windows does. */
export const claveArchivo = ({ carpeta, nombre }: ArchivoRef): string =>
  `${carpeta}/${nombre}`.toLowerCase();

const existenSchema = z.object({
  Existen: z.array(z.object({ Carpeta: z.string(), Nombre: z.string() })),
});

const enlaceSchema = z.object({ Token: z.string().min(1).max(4096) });

const enlaceZipSchema = z.object({ Token: z.string().min(1).max(200_000) });

export class FileApiError extends AppError {
  constructor() {
    super('El servicio de archivos no está disponible. Intente más tarde.', 502, 'FILE_API_ERROR');
  }
}

export function createArchivosClient(
  config: FileApiConfig,
  logger: Logger,
  fetchFn: typeof fetch = fetch,
): ArchivosClient {
  /** POST of JSON to an endpoint of api-file; null on 404 when `nullSi404`. */
  async function post<T>(
    endpoint: string,
    body: unknown,
    schema: z.ZodType<T>,
    nullSi404 = false,
  ): Promise<T | null> {
    const url = `${config.FILE_API_URL}/${endpoint}`;
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Api-Key': config.FILE_API_KEY,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.FILE_API_TIMEOUT_MS),
      });
    } catch (error) {
      logger.error({ err: error, url }, 'file API request failed');
      throw new FileApiError();
    }
    if (nullSi404 && response.status === 404) return null;
    if (!response.ok) {
      logger.error({ url, status: response.status }, 'file API answered with an error');
      throw new FileApiError();
    }
    let data: unknown;
    try {
      data = await response.json();
    } catch (error) {
      logger.error({ err: error, url }, 'file API answered with invalid JSON');
      throw new FileApiError();
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      logger.error({ url, issues: parsed.error.issues }, 'unexpected file API response');
      throw new FileApiError();
    }
    return parsed.data;
  }

  async function consultar(archivos: ArchivoRef[]): Promise<ArchivoRef[]> {
    const data = await post(
      'existen',
      { Archivos: archivos.map((a) => ({ Carpeta: a.carpeta, Nombre: a.nombre })) },
      existenSchema,
    );
    return (data?.Existen ?? []).map((a) => ({ carpeta: a.Carpeta, nombre: a.Nombre }));
  }

  return {
    async existen(archivos) {
      const unicos = new Map<string, ArchivoRef>();
      for (const archivo of archivos) {
        if (esArchivoValido(archivo)) unicos.set(claveArchivo(archivo), archivo);
        // Names come from the database: an odd one is logged and treated as missing.
        else logger.warn({ archivo }, 'file name with characters not allowed; treated as missing');
      }
      const pendientes = [...unicos.values()];
      const existen = new Set<string>();
      for (let i = 0; i < pendientes.length; i += LOTE) {
        for (const archivo of await consultar(pendientes.slice(i, i + LOTE))) {
          existen.add(claveArchivo(archivo));
        }
      }
      return existen;
    },

    async enlace(archivo, segundos) {
      if (!esArchivoValido(archivo)) return null;
      const data = await post(
        'enlace',
        { Carpeta: archivo.carpeta, Nombre: archivo.nombre, Segundos: segundos },
        enlaceSchema,
        true,
      );
      return data?.Token ?? null;
    },

    async enlaceZip({ carpeta, nombres, nombreZip }, segundos) {
      if (
        nombres.length === 0 ||
        nombres.length > MAXIMO_ARCHIVOS_ZIP ||
        !nombreZipValido(nombreZip) ||
        !nombres.every((nombre) => esArchivoValido({ carpeta, nombre }))
      ) {
        throw new AppError('Los archivos pedidos no son válidos.', 400, 'INVALID_FILES');
      }
      const data = await post(
        'enlace-zip',
        { Carpeta: carpeta, Nombres: nombres, NombreZip: nombreZip, Segundos: segundos },
        enlaceZipSchema,
      );
      if (!data) throw new FileApiError();
      return data.Token;
    },
  };
}
