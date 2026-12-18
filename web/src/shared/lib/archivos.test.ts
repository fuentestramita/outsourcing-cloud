import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { abrirArchivo } from './archivos';

function ventanaFalsa() {
  return { opener: {} as unknown, close: vi.fn() };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('abrirArchivo', () => {
  it('opens a tab and posts the token to the file server in it, with nothing in the URL', async () => {
    const ventana = ventanaFalsa();
    const open = vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
    const enviados: { action: string; target: string; method: string; token: string | null }[] = [];
    vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement,
    ) {
      enviados.push({
        action: this.action,
        target: this.target,
        method: this.method,
        token: new FormData(this).get('t') as string | null,
      });
    });
    const { calls } = fakeApi({
      'POST /api/archivos/abrir': () => ({
        status: 200,
        body: { url: 'https://files.test/api/archivo/v2/pdf', token: 'tok-1' },
      }),
    });

    await abrirArchivo('ref.firmada');

    expect(calls).toEqual([
      { key: 'POST /api/archivos/abrir', search: '', body: { ref: 'ref.firmada' } },
    ]);
    const nombreVentana = open.mock.calls[0]?.[1];
    expect(open).toHaveBeenCalledWith('about:blank', expect.stringMatching(/^archivo-/));
    expect(ventana.opener).toBeNull();
    expect(enviados).toEqual([
      {
        action: 'https://files.test/api/archivo/v2/pdf',
        target: nombreVentana,
        method: 'post',
        token: 'tok-1',
      },
    ]);
    expect(document.querySelector('form')).toBeNull();
  });

  it('closes the tab when the API refuses', async () => {
    const ventana = ventanaFalsa();
    vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
    fakeApi({
      'POST /api/archivos/abrir': () => ({
        status: 404,
        body: {
          error: { code: 'NOT_FOUND', message: 'El archivo ya no existe. Vuelva a buscar.' },
        },
      }),
    });

    await expect(abrirArchivo('ref')).rejects.toThrow('El archivo ya no existe');
    expect(ventana.close).toHaveBeenCalledOnce();
  });

  it('explains when the browser blocks the tab, without calling the API', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { calls } = fakeApi({});

    await expect(abrirArchivo('ref')).rejects.toThrow('bloqueó la pestaña');
    expect(calls).toEqual([]);
  });
});
