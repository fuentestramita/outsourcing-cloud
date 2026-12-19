import { ValidationError } from '../../shared/errors.js';
import { isKnownPerfil } from '../permissions/permissions.js';
import type { AuthRepository } from './auth.repository.js';
import { claveHeredada, hashClave, verificaClave, verificaGuardada } from './claves.js';
import type { SessionUser } from './session.js';

export interface AuthService {
  login(input: { usuario: string; clave: string; ip: string }): Promise<SessionUser | null>;
  /** Changes the password of the user; 400 if the current one does not match. */
  cambiarClave(user: SessionUser, claveActual: string, claveNueva: string): Promise<void>;
  isWithinSchedule(userId: number): Promise<boolean>;
}

/** spLogin truncates @Clave to varchar(20): a longer text could match by its beginning. */
const MAXIMO_TEXTO_PLANO = 20;

export function createAuthService(repository: AuthRepository): AuthService {
  let hashSenuelo: Promise<string> | undefined;

  /**
   * The account of that user name whose password is `clave`, within its schedule. An account with a
   * hash only accepts the hash; one without it is checked with spLogin and gets its hash then, so
   * every user moves to hashes at their first login.
   */
  const autenticar = async (
    userName: string,
    clave: string,
    soloId?: number,
  ): Promise<SessionUser | null> => {
    const cuentas = (await repository.cuentas(userName)).filter(
      (c) => soloId === undefined || c.user.id === soloId,
    );
    const sinHash = new Set<number>();
    let comprobada = false;
    for (const { user, clave: guardada, enHorario } of cuentas) {
      if (!guardada) {
        sinHash.add(user.id);
        continue;
      }
      comprobada = true;
      if ((await verificaGuardada(clave, guardada)) && enHorario) return user;
    }
    if (sinHash.size > 0 && clave.length <= MAXIMO_TEXTO_PLANO) {
      const coinciden = await repository.loginTextoPlano(userName, clave);
      const user = coinciden.find((u) => sinHash.has(u.id));
      if (user) {
        const hash = await hashClave(claveHeredada(clave));
        await repository.guardarHash(user.id, { hash, ignoraMayusculas: true }, true);
        return user;
      }
    }
    if (!comprobada) {
      // Same work as for a user with a hash: the time does not tell whether the user exists.
      hashSenuelo ??= hashClave('');
      await verificaClave(clave, await hashSenuelo);
    }
    return null;
  };

  return {
    async login({ usuario, clave, ip }) {
      const user = await autenticar(usuario.trim(), clave);
      // A Perfil the API does not know gets no permissions; refuse it like a wrong password.
      if (!user || !isKnownPerfil(user.perfil)) return null;
      await repository.insertUserTrace(user.id, ip);
      return user;
    },

    async cambiarClave(user, claveActual, claveNueva) {
      if (!(await autenticar(user.userName, claveActual, user.id))) {
        throw new ValidationError([
          {
            path: 'body.claveActual',
            message: 'La clave antigua no coincide. Por favor reingrese la clave antigua',
          },
        ]);
      }
      const hash = await hashClave(claveNueva);
      await repository.guardarHash(user.id, { hash, ignoraMayusculas: false }, false);
    },

    isWithinSchedule(userId) {
      return repository.validaHorario(userId);
    },
  };
}
