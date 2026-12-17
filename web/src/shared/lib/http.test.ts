import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { HttpError, onUnauthorized, request, requestVoid } from './http';

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  onUnauthorized(undefined);
});

describe('request', () => {
  const schema = z.object({ id: z.number(), descripcion: z.string() });

  it('calls /api with credentials and the CSRF header, and validates the answer', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 1, descripcion: 'Leasing' }));

    const result = await request('/propuestas/1', schema);

    expect(result).toEqual({ id: 1, descripcion: 'Leasing' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/propuestas/1');
    expect(init?.credentials).toBe('include');
    expect(init?.headers).toMatchObject({ 'X-Requested-With': 'tramita' });
  });

  it('sends JSON bodies and drops empty query values', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 2, descripcion: 'x' }));

    await request('/propuestas', schema, {
      method: 'POST',
      body: { descripcion: 'x' },
      query: { producto: 'T', vacio: '', nada: undefined },
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/propuestas?producto=T');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"descripcion":"x"}');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });
  });

  it('rejects an answer that does not match the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'uno' }));
    await expect(request('/x', schema)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('turns API errors into HttpError with details and request id', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Datos inválidos',
          details: [{ path: 'body.descripcion', message: 'Requerido' }],
          requestId: 'req-1',
        },
      }),
    );

    const error = await request('/x', schema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Datos inválidos',
      requestId: 'req-1',
      details: [{ path: 'body.descripcion', message: 'Requerido' }],
    });
  });

  it('calls the unauthorized handler on 401', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'x' } }),
    );

    await expect(request('/x', schema)).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledOnce();
    expect(handler.mock.calls[0]?.[0]).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('skips the unauthorized handler when asked to', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { code: 'INVALID_CREDENTIALS', message: 'x' } }),
    );

    await expect(request('/x', schema, { ignoreUnauthorized: true })).rejects.toMatchObject({
      status: 401,
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it('reports network failures with status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(request('/x', schema)).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('uses a generic message when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(request('/x', schema)).rejects.toMatchObject({
      status: 502,
      code: 'HTTP_502',
      message: 'Ocurrió un error inesperado',
    });
  });
});

describe('requestVoid', () => {
  it('accepts 204 without a body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(requestVoid('/propuestas/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
