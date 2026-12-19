import { HttpError, request, requestVoid } from '../../../shared/lib/http';
import type { LoginForm } from '../schemas';
import { sesionSchema, type Sesion } from '../types';

/** Current session, or null when there is none (401). */
export async function fetchSesion(signal?: AbortSignal): Promise<Sesion | null> {
  try {
    return await request('/auth/me', sesionSchema, {
      ignoreUnauthorized: true,
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) return null;
    throw error;
  }
}

export function login(datos: LoginForm): Promise<Sesion> {
  return request('/auth/login', sesionSchema, {
    method: 'POST',
    body: datos,
    ignoreUnauthorized: true,
  });
}

export function logout(): Promise<void> {
  return requestVoid('/auth/logout', { method: 'POST', ignoreUnauthorized: true });
}

export function cambiarClave(datos: { claveActual: string; claveNueva: string }): Promise<void> {
  return requestVoid('/auth/clave', { method: 'PUT', body: datos });
}

export function seleccionarCliente(clienteId: number): Promise<Sesion> {
  return request('/auth/cliente', sesionSchema, { method: 'PUT', body: { clienteId } });
}
