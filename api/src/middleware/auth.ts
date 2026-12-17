import type { Request, RequestHandler } from 'express';
import type { AuthService } from '../modules/auth/auth.service.js';
import type { Session, SessionManager } from '../modules/auth/session.js';
import { hasPermission, type Permission } from '../modules/permissions/permissions.js';
import { AppError, ForbiddenError, UnauthorizedError } from '../shared/errors.js';

export class OutsideScheduleError extends AppError {
  constructor() {
    super(
      'Su horario de acceso terminó. Inicie sesión dentro de su horario.',
      401,
      'OUTSIDE_SCHEDULE',
    );
  }
}

export class ClienteRequeridoError extends AppError {
  constructor() {
    super('Debe seleccionar un cliente', 409, 'CLIENTE_REQUERIDO');
  }
}

/**
 * Requires a valid session and, like validalogin.asp, checks the user's schedule on every
 * request. Extends the session while the user is active.
 */
export function createRequireAuth(sessions: SessionManager, auth: AuthService): RequestHandler {
  return async (req, res, next) => {
    const current = await sessions.read(req);
    if (!current) {
      sessions.clear(res);
      throw new UnauthorizedError();
    }
    if (!(await auth.isWithinSchedule(current.session.user.id))) {
      sessions.clear(res);
      throw new OutsideScheduleError();
    }
    req.auth = current.session;
    await sessions.renewIfNeeded(res, current.session, current.issuedAt);
    next();
  };
}

/** The session of an authenticated request (after requireAuth). */
export function getAuth(req: Request): Session {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth;
}

export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!hasPermission(getAuth(req).user.perfil, permission)) throw new ForbiddenError();
    next();
  };
}

/** For modules that work on the active client (it is kept in the session, never sent by the web). */
export const requireCliente: RequestHandler = (req, _res, next) => {
  getCliente(req);
  next();
};

/** The active client of the session (409 if the user has not chosen one). */
export function getCliente(req: Request): NonNullable<Session['cliente']> {
  const { cliente } = getAuth(req);
  if (!cliente) throw new ClienteRequeridoError();
  return cliente;
}
