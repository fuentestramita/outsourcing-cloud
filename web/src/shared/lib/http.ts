import type { z } from 'zod';

export interface ErrorDetail {
  path: string;
  message: string;
}

/** Error of a call to the API, with the code and message the API sent. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ErrorDetail[] = [],
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /** Do not call the global 401 handler (login and session check handle 401 themselves). */
  ignoreUnauthorized?: boolean;
  /** Lets the request finish after the page is closed (small bodies only). */
  keepalive?: boolean;
}

const API_BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

let unauthorizedHandler: ((error: HttpError) => void) | undefined;

/** Registers what to do when the API answers 401 (the app redirects to the login screen). */
export function onUnauthorized(handler: ((error: HttpError) => void) | undefined): void {
  unauthorizedHandler = handler;
}

/** Calls the API and validates the JSON answer with the schema. */
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const response = await send(path, options);
  const result = schema.safeParse(await response.json());
  if (!result.success) {
    throw new HttpError(
      response.status,
      'INVALID_RESPONSE',
      'La respuesta del servidor no tiene el formato esperado',
    );
  }
  return result.data;
}

/** Calls the API when no body is expected back (e.g. 204 on delete). */
export async function requestVoid(path: string, options: RequestOptions = {}): Promise<void> {
  await send(path, options);
}

/** Absolute URL of an API resource for attributes the browser loads itself (e.g. <img src>). */
export const urlApi = (path: string): string => `${API_BASE}${path}`;

const ARCHIVO = /filename="([^"]+)"/;

/**
 * Downloads a file from the API (e.g. an Excel export) with the session cookie and saves it with
 * the name the API gives in Content-Disposition.
 */
export async function descargarArchivo(
  path: string,
  nombrePorDefecto: string,
  options: RequestOptions = {},
): Promise<void> {
  const response = await send(path, options);
  const archivo = await response.blob();
  const nombre =
    ARCHIVO.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? nombrePorDefecto;
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

async function send(
  path: string,
  { method = 'GET', body, query, signal, ignoreUnauthorized = false, keepalive }: RequestOptions,
) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    // Custom header required by the API on every call (CSRF protection with cookie sessions).
    'X-Requested-With': 'tramita',
  };
  // A FormData body (file upload) sets its own multipart Content-Type.
  const formulario = body instanceof FormData;
  if (body !== undefined && !formulario) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      credentials: 'include',
      ...(body === undefined ? {} : { body: formulario ? body : JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
      ...(keepalive ? { keepalive } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new HttpError(0, 'NETWORK_ERROR', 'No se pudo conectar con el servidor');
  }

  if (!response.ok) {
    const httpError = await toHttpError(response);
    if (httpError.status === 401 && !ignoreUnauthorized) unauthorizedHandler?.(httpError);
    throw httpError;
  }
  return response;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${API_BASE}${path}${search ? `?${search}` : ''}`;
}

interface ApiErrorBody {
  error?: { code?: unknown; message?: unknown; details?: unknown; requestId?: unknown };
}

async function toHttpError(response: Response): Promise<HttpError> {
  let body: ApiErrorBody = {};
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    // Not JSON (e.g. a proxy error page): fall back to a generic message.
  }
  const error = body.error ?? {};
  return new HttpError(
    response.status,
    typeof error.code === 'string' ? error.code : `HTTP_${response.status}`,
    typeof error.message === 'string' ? error.message : 'Ocurrió un error inesperado',
    Array.isArray(error.details) ? (error.details as ErrorDetail[]) : [],
    typeof error.requestId === 'string' ? error.requestId : undefined,
  );
}
