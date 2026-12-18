import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'primeraInscripcion.ver', 'transferencia.ver'],
};

const certificado = {
  tipo: 'leasing',
  fecha: '18 de diciembre de 2026',
  emisor: { nombre: 'Banco Zeta', rut: '97.036.000-K' },
  encabezado: { imagen: 'logo.jpg', ancho: 245 },
  nroFactura: '43651',
  nroOperacion: '612476',
  razonSocialCliente: 'EMPRESA SPA',
  rutCliente: '76.000.000-0',
  vencimiento: '01 de abril de 2028',
  vehiculo: { tipo: 'CAMIONETA', marca: 'MARCA X', modelo: 'MODELO Y', color: 'NEGRO', ppu: '' },
  parrafos: [],
  firmas: [
    {
      imagen: 'firma1.jpg',
      lineas: [{ texto: 'NOMBRE FIRMANTE', negrita: true }, { texto: 'CARGO' }],
    },
    { imagen: 'firma2.jpg', margenSuperior: 52 },
  ],
};

function api(respuesta: { status: number; body: unknown } = { status: 200, body: certificado }) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/certificados/primeraInscripcion/leasing': () => respuesta,
    'POST /api/certificados/transferencia/copec': () => ({
      status: 200,
      body: { ...certificado, tipo: 'copec' },
    }),
    'POST /api/certificados/primeraInscripcion/tag': () => ({
      status: 200,
      body: {
        ...certificado,
        tipo: 'tag',
        parrafos: ['PRIMERO: texto del banco.', 'SEGUNDO: otro párrafo.'],
      },
    }),
  });
}

describe('ImprimirCertificadoPage', () => {
  it('shows the Leasing certificate without the layout, asks for it once and prints', async () => {
    const { calls } = api();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/primeraInscripcion/leasing/77');

    expect(
      await screen.findByRole('heading', { name: 'CERTIFICADO OBTENCIÓN DE TAG' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/En Santiago, 18 de diciembre de 2026, Banco Zeta, Rut 97.036.000-K/),
    ).toBeInTheDocument();
    expect(screen.getByText(/vencimiento de fecha 01 de abril de 2028/)).toBeInTheDocument();
    expect(screen.getByText(/dispositivo electrónico de tele peaje/)).toBeInTheDocument();
    // Leasing always has the Patente column, even without PPU.
    expect(screen.getByRole('columnheader', { name: 'Patente' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Logo del banco' })).toHaveAttribute(
      'src',
      '/api/certificados/imagenes/logo.jpg',
    );
    expect(screen.getByText('NOMBRE FIRMANTE')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Firma' })).toHaveAttribute(
      'src',
      '/api/certificados/imagenes/firma2.jpg',
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(imprimir).toHaveBeenCalledTimes(1);
    });
    expect(calls.filter((c) => c.key.startsWith('POST /api/certificados'))).toEqual([
      {
        key: 'POST /api/certificados/primeraInscripcion/leasing',
        search: '',
        body: { maestroId: 77 },
      },
    ]);
  });

  it('Copec has its own text and no Patente without PPU', async () => {
    api();
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/transferencia/copec/77');

    expect(await screen.findByRole('heading', { name: 'CERTIFICADO' })).toBeInTheDocument();
    expect(screen.getByText(/tarjeta de Combustible COPEC Card/)).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Patente' })).not.toBeInTheDocument();
  });

  it('TAG shows the paragraphs of the bank and the date at the end', async () => {
    api();
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/primeraInscripcion/tag/77');

    expect(await screen.findByText('PRIMERO: texto del banco.')).toBeInTheDocument();
    expect(screen.getByText('SEGUNDO: otro párrafo.')).toBeInTheDocument();
    expect(screen.getByText('Santiago, 18 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the API message and does not print on error', async () => {
    api({
      status: 503,
      body: {
        error: {
          code: 'CERTIFICADOS_NO_CONFIGURADOS',
          message: 'Los certificados no están configurados en el servidor.',
        },
      },
    });
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/primeraInscripcion/leasing/77');

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el certificado.');
    expect(imprimir).not.toHaveBeenCalled();
  });

  it('rejects an unknown certificate without calling the API', async () => {
    const { calls } = api();
    renderApp('/certificados/primeraInscripcion/otro/77');
    expect(await screen.findByRole('alert')).toHaveTextContent('El certificado pedido no existe.');
    expect(calls.some((c) => c.key.startsWith('POST'))).toBe(false);
  });
});
