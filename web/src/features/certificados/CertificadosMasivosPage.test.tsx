import { screen } from '@testing-library/react';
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
  permisos: ['clientes.seleccionar', 'productos.ver'],
};

const certificado = {
  tipo: 'leasing',
  fecha: '18 de diciembre de 2026',
  emisor: { nombre: 'Banco Zeta', rut: '97.036.000-K' },
  encabezado: null,
  nroFactura: '43651',
  nroOperacion: '612476',
  razonSocialCliente: 'EMPRESA SPA',
  rutCliente: '76.000.000-0',
  vencimiento: '01 de abril de 2028',
  vehiculo: {
    tipo: 'CAMIONETA',
    marca: 'MARCA X',
    modelo: 'MODELO Y',
    color: 'NEGRO',
    ppu: 'BCDF12-K',
  },
  parrafos: [],
  firmas: [],
};

describe('CertificadosMasivosPage', () => {
  it('asks with the Productos filters and prints Leasing and Copec of each record', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion }),
      'GET /api/certificados/masivos': () => ({
        status: 200,
        body: { certificados: [certificado, { ...certificado, tipo: 'copec' }] },
      }),
    });
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/masivos?producto=P&ppu=BCDF12');

    expect(
      await screen.findByRole('heading', { name: 'CERTIFICADO OBTENCIÓN DE TAG' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'CERTIFICADO' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await vi.waitFor(() => {
      expect(imprimir).toHaveBeenCalledOnce();
    });
    const pedido = calls.find((c) => c.key === 'GET /api/certificados/masivos');
    expect(pedido?.search).toContain('producto=P');
    expect(pedido?.search).toContain('ppu=BCDF12');
  });

  it('says when the filter has no records and does not print', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion }),
      'GET /api/certificados/masivos': () => ({ status: 200, body: { certificados: [] } }),
    });
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/certificados/masivos?producto=P');
    expect(await screen.findByText('No hay registros con estos filtros.')).toBeInTheDocument();
    expect(imprimir).not.toHaveBeenCalled();
  });
});
