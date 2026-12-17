import { vi } from 'vitest';

export interface FakeReply {
  status: number;
  body?: unknown;
}

type Handler = (body: unknown, search: URLSearchParams) => FakeReply;

/** Replaces fetch with handlers keyed by "METHOD /api/path". Unknown routes answer 404. */
export function fakeApi(handlers: Record<string, Handler>) {
  const calls: { key: string; search: string; body: unknown }[] = [];
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
    const key = `${init?.method ?? 'GET'} ${url.pathname}`;
    const body: unknown =
      typeof init?.body === 'string'
        ? JSON.parse(init.body)
        : init?.body instanceof FormData
          ? Object.fromEntries(init.body.entries())
          : undefined;
    calls.push({ key, search: url.search, body });
    const reply = handlers[key]?.(body, url.searchParams) ?? {
      status: 404,
      body: { error: { code: 'NOT_FOUND', message: 'No encontrado' } },
    };
    return Promise.resolve(
      new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
        status: reply.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls };
}

export const sesionDePrueba = {
  usuario: { id: 5, userName: '11.111.111-1', nombre: 'Ana Pérez', perfil: 0 },
  cliente: null,
  permisos: ['clientes.seleccionar', 'propuestas.ver'],
};

export const noAutorizado: FakeReply = {
  status: 401,
  body: { error: { code: 'UNAUTHORIZED', message: 'Debe iniciar sesión' } },
};
