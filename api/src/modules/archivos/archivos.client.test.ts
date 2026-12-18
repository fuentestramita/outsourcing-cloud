import { describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../shared/logger.js';
import {
  claveArchivo,
  createArchivosClient,
  esArchivoValido,
  FileApiError,
} from './archivos.client.js';

const config = {
  FILE_API_URL: 'https://files.test/fileapi/api/archivo/v2',
  FILE_API_KEY: 'test-file-api-key-with-32-characters!!',
  FILE_API_TIMEOUT_MS: 5000,
};
const santander = (nombre: string) => ({ carpeta: 'Banco Santander', nombre });

function fakeFetch(
  respond: (body: { Archivos: { Carpeta: string; Nombre: string }[] }) => Response,
) {
  return vi.fn<typeof fetch>((_url, init) =>
    Promise.resolve(respond(JSON.parse(init?.body as string) as never)),
  );
}

/** api-file answers with the files that exist among those asked. */
const existenSolo = (nombres: string[]) =>
  fakeFetch(({ Archivos }) =>
    Response.json({ Existen: Archivos.filter((a) => nombres.includes(a.Nombre)) }),
  );

const client = (fetchFn: typeof fetch) =>
  createArchivosClient(config, createLogger('silent'), fetchFn);

describe('archivos client', () => {
  it('asks api-file once, with the service key, and returns the keys of the files that exist', async () => {
    const fetchFn = existenSolo(['RBCDF12.pdf']);
    const existen = await client(fetchFn).existen([
      santander('RBCDF12.pdf'),
      santander('BCDF12.pdf'),
      santander('RBCDF12.pdf'),
    ]);
    expect([...existen]).toEqual([claveArchivo(santander('RBCDF12.pdf'))]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe(`${config.FILE_API_URL}/existen`);
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('X-Api-Key')).toBe(config.FILE_API_KEY);
    // Repeated names are asked once.
    expect(JSON.parse(init?.body as string)).toEqual({
      Archivos: [
        { Carpeta: 'Banco Santander', Nombre: 'RBCDF12.pdf' },
        { Carpeta: 'Banco Santander', Nombre: 'BCDF12.pdf' },
      ],
    });
  });

  it('ignores case, as the Windows file server does', async () => {
    const existen = await client(existenSolo(['rbcdf12.PDF'])).existen([santander('rbcdf12.PDF')]);
    expect(existen.has(claveArchivo(santander('RBCDF12.pdf')))).toBe(true);
  });

  it('asks in batches of 500', async () => {
    const fetchFn = existenSolo([]);
    const nombres = Array.from({ length: 1001 }, (_, i) => santander(`P${String(i)}.pdf`));
    await client(fetchFn).existen(nombres);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('does not call api-file for names that could leave the folder or are not PDFs', async () => {
    const fetchFn = existenSolo([]);
    await expect(
      client(fetchFn).existen([
        { carpeta: '..', nombre: 'x.pdf' },
        santander('..\\..\\win.ini'),
        santander('a/b.pdf'),
        santander('nota.txt'),
        santander('.pdf'),
        { carpeta: ' Banco', nombre: 'x.pdf' },
      ]),
    ).resolves.toEqual(new Set());
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('accepts the names the screens use', () => {
    for (const nombre of ['PBBKW34.pdf', 'TE12-2024.pdf', 'P2_Liquidacion_032024.pdf']) {
      expect(esArchivoValido(santander(nombre))).toBe(true);
    }
    expect(esArchivoValido({ carpeta: 'DOCUMENTOS BANCO', nombre: 'Ñuñoa_1.pdf' })).toBe(true);
  });

  it.each([
    ['an error status', () => Promise.resolve(new Response('x', { status: 500 }))],
    ['invalid JSON', () => Promise.resolve(new Response('not json'))],
    ['an unexpected shape', () => Promise.resolve(Response.json({ Existe: true }))],
    ['a network failure', () => Promise.reject(new Error('ECONNREFUSED'))],
  ])('fails with FileApiError on %s', async (_caso, respond) => {
    const fetchFn = vi.fn<typeof fetch>(respond);
    await expect(client(fetchFn).existen([santander('X.pdf')])).rejects.toBeInstanceOf(
      FileApiError,
    );
  });

  describe('enlace', () => {
    it('asks api-file for a download token of one file, with the key and the validity', async () => {
      const fetchFn = vi.fn<typeof fetch>(() =>
        Promise.resolve(Response.json({ Token: 'opaco', Vence: 1800000060 })),
      );
      const token = await client(fetchFn).enlace(santander('RBCDF12.pdf'), 60);
      expect(token).toBe('opaco');
      const [url, init] = fetchFn.mock.calls[0] ?? [];
      expect(url).toBe(`${config.FILE_API_URL}/enlace`);
      expect(init?.method).toBe('POST');
      expect(new Headers(init?.headers).get('X-Api-Key')).toBe(config.FILE_API_KEY);
      expect(JSON.parse(init?.body as string)).toEqual({
        Carpeta: 'Banco Santander',
        Nombre: 'RBCDF12.pdf',
        Segundos: 60,
      });
    });

    it('answers null when the file does not exist or the name is not allowed', async () => {
      const fetchFn = vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response(null, { status: 404 })),
      );
      expect(await client(fetchFn).enlace(santander('NO.pdf'), 60)).toBeNull();
      expect(await client(fetchFn).enlace(santander('../x.pdf'), 60)).toBeNull();
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it('fails with FileApiError on another error status', async () => {
      const fetchFn = vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response(null, { status: 401 })),
      );
      await expect(client(fetchFn).enlace(santander('X.pdf'), 60)).rejects.toBeInstanceOf(
        FileApiError,
      );
    });
  });

  describe('enlaceZip', () => {
    const lote = {
      carpeta: 'Banco Santander',
      nombres: ['TBCDF12.pdf', 'TKLMN34.pdf'],
      nombreZip: 'PDF_Transferencia_4_2025.zip',
    };

    it('asks api-file for a ZIP token with the key, the files and the validity', async () => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ Token: 'zz' })));
      expect(await client(fetchFn).enlaceZip(lote, 60)).toBe('zz');
      const [url, init] = fetchFn.mock.calls[0] ?? [];
      expect(url).toBe(`${config.FILE_API_URL}/enlace-zip`);
      expect(new Headers(init?.headers).get('X-Api-Key')).toBe(config.FILE_API_KEY);
      expect(JSON.parse(init?.body as string)).toEqual({
        Carpeta: 'Banco Santander',
        Nombres: lote.nombres,
        NombreZip: lote.nombreZip,
        Segundos: 60,
      });
    });

    it('does not call api-file with names not allowed, no files or a wrong ZIP name', async () => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ Token: 'zz' })));
      for (const malo of [
        { ...lote, nombres: ['../x.pdf'] },
        { ...lote, nombres: [] },
        { ...lote, nombreZip: 'a b.zip' },
        { ...lote, nombreZip: 'x.pdf' },
      ]) {
        await expect(client(fetchFn).enlaceZip(malo, 60)).rejects.toMatchObject({ status: 400 });
      }
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it('fails with FileApiError when api-file answers an error', async () => {
      const fetchFn = vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response(null, { status: 404 })),
      );
      await expect(client(fetchFn).enlaceZip(lote, 60)).rejects.toBeInstanceOf(FileApiError);
    });
  });
});
