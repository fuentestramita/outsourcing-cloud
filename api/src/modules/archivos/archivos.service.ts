import { createHmac } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import type { Env } from '../../config/env.js';
import type { Session } from '../auth/session.js';
import { hasPermission, PERMISSIONS, type Permission } from '../permissions/permissions.js';
import { AppError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type { Logger } from '../../shared/logger.js';
import {
  claveArchivo,
  MAXIMO_ARCHIVOS_ZIP,
  type ArchivoRef,
  type ArchivosClient,
} from './archivos.client.js';

/**
 * PDF links of the screens.
 *
 * 1. A module, after checking session, permission and that the record is the active client's,
 *    asks `enlaces` for the files of a page: for each one, the names to try in order (the ASP
 *    tries e.g. "R<ppu>.pdf" and then "<ppu>.pdf"). One call to api-file answers which exist.
 * 2. For each one that exists the screen gets its name and an opaque reference (`ref`): a token
 *    signed by this API with the folder, the name, the user, the client and the permission.
 *    The web never sends a file name.
 * 3. On click, POST /api/archivos/abrir { ref } checks the reference against the session and asks
 *    api-file for a download token (issued with api-file's own clock, encrypted, valid a few
 *    seconds). The browser posts the token to api-file in a new tab: no file data in any URL.
 */

export interface EnlaceArchivo {
  nombre: string;
  ref: string;
}

/** A file of a screen: its folder and the names to try, in order. */
export interface SolicitudEnlace {
  carpeta: string;
  candidatos: string[];
}

/** Who asks for the links: the reference is only valid for this user, client and permission. */
export interface ContextoEnlace {
  userId: number;
  clienteId: number | null;
  permiso: Permission;
}

export interface ArchivosService {
  /** One link (or null) per request, in the same order. Without the file service, all null. */
  enlaces(
    contexto: ContextoEnlace,
    solicitudes: SolicitudEnlace[],
  ): Promise<(EnlaceArchivo | null)[]>;
  /** Where and with what the browser downloads a file, after checking the reference against the session. */
  descarga(ref: string, session: Session): Promise<Descarga>;
  /**
   * A ZIP of the files of one folder that exist, among `nombres` (Genera DVD). The caller has
   * already checked session, permission and client. Without any file, `descarga` is null.
   */
  lote(carpeta: string, nombres: string[], nombreZip: string): Promise<Lote>;
}

export interface Lote {
  /** Files that go in the ZIP. */
  archivos: number;
  descarga: Descarga | null;
}

/** The browser posts `token` (form field "t") to `url` in a new tab: nothing goes in the URL. */
export interface Descarga {
  url: string;
  token: string;
}

export type ArchivosEnv = Pick<
  Env,
  'SESSION_SECRET' | 'SESSION_MAX_HOURS' | 'FILE_API_URL' | 'FILE_URL_TTL_SECONDS'
>;

const AUDIENCE = 'tramita-archivo';
const ISSUER = 'tramita-outsourcing-api';

const claimsSchema = z.object({
  sub: z.string().regex(/^\d+$/),
  c: z.string(),
  n: z.string(),
  cli: z.number().int().nullable(),
  prm: z.enum(PERMISSIONS),
});

export function createArchivosService(
  client: ArchivosClient,
  env: ArchivosEnv,
  logger: Logger,
  now = () => Date.now(),
): ArchivosService {
  // Own key, derived from the session secret: a reference can never pass as a session.
  const key = createHmac('sha256', env.SESSION_SECRET).update('tramita-archivo-ref').digest();
  const nowSeconds = () => Math.floor(now() / 1000);

  const referencia = (contexto: ContextoEnlace, archivo: ArchivoRef) =>
    new SignJWT({
      c: archivo.carpeta,
      n: archivo.nombre,
      cli: contexto.clienteId,
      prm: contexto.permiso,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(contexto.userId))
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(nowSeconds())
      .setExpirationTime(nowSeconds() + env.SESSION_MAX_HOURS * 3600)
      .sign(key);

  async function existentes(solicitudes: SolicitudEnlace[]): Promise<Set<string> | null> {
    const archivos = solicitudes.flatMap(({ carpeta, candidatos }) =>
      candidatos.map((nombre) => ({ carpeta, nombre })),
    );
    if (archivos.length === 0) return new Set();
    try {
      return await client.existen(archivos);
    } catch (error) {
      // The screen still works without its links; the error is already logged by the client.
      logger.warn({ err: error }, 'PDF links left out: file service unavailable');
      return null;
    }
  }

  return {
    async enlaces(contexto, solicitudes) {
      const existen = await existentes(solicitudes);
      return Promise.all(
        solicitudes.map(async ({ carpeta, candidatos }) => {
          const nombre = candidatos.find((n) => existen?.has(claveArchivo({ carpeta, nombre: n })));
          return nombre ? { nombre, ref: await referencia(contexto, { carpeta, nombre }) } : null;
        }),
      );
    },

    async descarga(ref, session) {
      let claims: z.infer<typeof claimsSchema>;
      try {
        const { payload } = await jwtVerify(ref, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
          currentDate: new Date(now()),
        });
        claims = claimsSchema.parse(payload);
      } catch {
        throw new NotFoundError('El enlace del archivo no es válido o venció. Vuelva a buscar.');
      }
      if (Number(claims.sub) !== session.user.id) throw new ForbiddenError();
      if (!hasPermission(session.user.perfil, claims.prm)) throw new ForbiddenError();
      if (claims.cli !== null && claims.cli !== session.cliente?.id) {
        throw new NotFoundError('El archivo no es del cliente activo. Vuelva a buscar.');
      }
      // api-file issues the token with its own clock: this server's time does not matter.
      const token = await client.enlace(
        { carpeta: claims.c, nombre: claims.n },
        env.FILE_URL_TTL_SECONDS,
      );
      if (!token) throw new NotFoundError('El archivo ya no existe. Vuelva a buscar.');
      return { url: `${env.FILE_API_URL}/pdf`, token };
    },

    async lote(carpeta, nombres, nombreZip) {
      const existen = await client.existen(nombres.map((nombre) => ({ carpeta, nombre })));
      const vistos = new Set<string>();
      const incluidos = nombres.filter((nombre) => {
        const clave = claveArchivo({ carpeta, nombre });
        if (!existen.has(clave) || vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      });
      if (incluidos.length === 0) return { archivos: 0, descarga: null };
      if (incluidos.length > MAXIMO_ARCHIVOS_ZIP) {
        throw new AppError(
          `Son ${String(incluidos.length)} archivos y el máximo por descarga es ${String(MAXIMO_ARCHIVOS_ZIP)}. Acote la búsqueda con los correlativos.`,
          400,
          'TOO_MANY_FILES',
        );
      }
      const token = await client.enlaceZip(
        { carpeta, nombres: incluidos, nombreZip },
        env.FILE_URL_TTL_SECONDS,
      );
      return { archivos: incluidos.length, descarga: { url: `${env.FILE_API_URL}/zip`, token } };
    },
  };
}
