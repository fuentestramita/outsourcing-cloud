import type { Request, RequestHandler, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { AppError, NotFoundError } from '../../shared/errors.js';
import type { ClientesService } from '../clientes/clientes.service.js';
import { permissionsFor } from '../permissions/permissions.js';
import { cambiarClaveSchemas, loginSchemas, seleccionarClienteSchemas } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';
import type { Session, SessionManager } from './session.js';

export class InvalidCredentialsError extends AppError {
  constructor() {
    // Same message whether the user, the password or the schedule failed (as spLogin does).
    super('Usuario o clave incorrectos', 401, 'INVALID_CREDENTIALS');
  }
}

function toMe(session: Session) {
  const { user, cliente } = session;
  return {
    usuario: { id: user.id, userName: user.userName, nombre: user.nombre, perfil: user.perfil },
    cliente,
    permisos: permissionsFor(user.perfil),
  };
}

interface Deps {
  auth: AuthService;
  clientes: ClientesService;
  sessions: SessionManager;
}

export function createAuthController({ auth, clientes, sessions }: Deps) {
  const login: RequestHandler = async (req: Request, res: Response) => {
    const { body } = getValidated(res, loginSchemas);
    const user = await auth.login({ ...body, ip: req.ip ?? 'desconocida' });
    if (!user) throw new InvalidCredentialsError();
    const session: Session = { user, cliente: null, authTime: Math.floor(Date.now() / 1000) };
    await sessions.issue(res, session);
    req.log.info({ userId: user.id }, 'login');
    res.json(toMe(session));
  };

  const logout: RequestHandler = (_req, res) => {
    sessions.clear(res);
    res.status(204).end();
  };

  const me: RequestHandler = (req, res) => {
    res.json(toMe(getAuth(req)));
  };

  const seleccionarCliente: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, seleccionarClienteSchemas);
    const cliente = await clientes.findActivo(body.clienteId);
    if (!cliente) throw new NotFoundError('El cliente no existe o no está activo');
    const session: Session = {
      ...getAuth(req),
      cliente: { id: cliente.id, nombre: cliente.nombre },
    };
    await sessions.issue(res, session);
    res.json(toMe(session));
  };

  const cambiarClave: RequestHandler = async (req, res) => {
    const { body } = getValidated(res, cambiarClaveSchemas);
    const { user } = getAuth(req);
    await auth.cambiarClave(user, body.claveActual, body.claveNueva);
    req.log.info({ userId: user.id }, 'clave cambiada');
    res.status(204).end();
  };

  return { login, logout, me, seleccionarCliente, cambiarClave };
}
