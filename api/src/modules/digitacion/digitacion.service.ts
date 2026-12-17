import { createHmac, timingSafeEqual } from 'node:crypto';
import { hasPermission } from '../permissions/permissions.js';
import type { SessionUser } from '../auth/session.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type { DigitacionRepository } from './digitacion.repository.js';
import { PANTALLAS, type Pantalla } from './digitacion.schemas.js';

/** Where the request comes from, as REMOTE_HOST in the ASP. */
export interface Origen {
  user: SessionUser;
  host: string;
}

export interface DigitacionService {
  /** Records that the user opened the screen; returns the signed id to close it. */
  iniciar(origen: Origen, pantalla: Pantalla): Promise<string>;
  /** Records the end time of a visit started by the same user. */
  terminar(origen: Origen, registro: string): Promise<void>;
}

const REGISTRO = /^(\d{1,18})\.(\d{1,3})\.([\w-]{43})$/;

/**
 * The web only gets back "id.screen.signature": the signature ties the row to the user and the
 * screen, so a user cannot close someone else's row or change the name of the screen.
 */
export function createDigitacionService(
  repository: DigitacionRepository,
  secret: string,
): DigitacionService {
  const claves = Object.keys(PANTALLAS) as Pantalla[];
  const firmar = (id: number, indice: number, userId: number) =>
    createHmac('sha256', secret)
      .update(`digitacion:${String(id)}:${String(indice)}:${String(userId)}`)
      .digest('base64url');

  return {
    async iniciar({ user, host }, pantalla) {
      const { formulario, permiso } = PANTALLAS[pantalla];
      if (!hasPermission(user.perfil, permiso)) throw new ForbiddenError();
      const id = await repository.iniciar({ userId: user.id, formulario, host });
      const indice = claves.indexOf(pantalla);
      return `${String(id)}.${String(indice)}.${firmar(id, indice, user.id)}`;
    },

    async terminar({ user, host }, registro) {
      const match = REGISTRO.exec(registro);
      const id = Number(match?.[1]);
      const indice = Number(match?.[2]);
      const pantalla = claves[indice];
      const firma = Buffer.from(match?.[3] ?? '');
      const esperada = Buffer.from(firmar(id, indice, user.id));
      if (
        !match ||
        !pantalla ||
        firma.length !== esperada.length ||
        !timingSafeEqual(firma, esperada)
      ) {
        throw new NotFoundError('Registro no encontrado');
      }
      await repository.terminar(id, {
        userId: user.id,
        formulario: PANTALLAS[pantalla].formulario,
        host,
      });
    },
  };
}
