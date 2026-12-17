import { isKnownPerfil } from '../permissions/permissions.js';
import type { AuthRepository } from './auth.repository.js';
import type { SessionUser } from './session.js';

export interface AuthService {
  login(input: { usuario: string; clave: string; ip: string }): Promise<SessionUser | null>;
  isWithinSchedule(userId: number): Promise<boolean>;
}

export function createAuthService(repository: AuthRepository): AuthService {
  return {
    async login({ usuario, clave, ip }) {
      const user = await repository.login(usuario.trim(), clave);
      // A Perfil the API does not know gets no permissions; refuse it like a wrong password.
      if (!user || !isKnownPerfil(user.perfil)) return null;
      await repository.insertUserTrace(user.id, ip);
      return user;
    },

    isWithinSchedule(userId) {
      return repository.validaHorario(userId);
    },
  };
}
