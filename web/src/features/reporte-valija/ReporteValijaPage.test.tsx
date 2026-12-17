import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  permisos: ['clientes.seleccionar', 'reporteValija.ver'],
};

const fila = {
  id: 900,
  fecha: '15/12/2026',
  nroValija: '4512',
  de: 'TRAMITA',
  ejecutivo: 'Ejecutivo Uno',
  sucursal: 'Sucursal Centro',
  nroOperacion: '7788',
  ppu: 'BCDF12',
  nroPlacas: '2',
  producto: 'TAG / PLACAS',
  correlativoEntrega: '',
};

const TITULOS = [
  '#',
  'FECHA',
  'NROVALIJA',
  'DE',
  'EJECUTIVO',
  'SUCURSAL',
  'NRO.OPERACION/CONTRATO',
  'PPU',
  'NRO.PLACAS',
  'PRODUCTO',
  'CORRELATIVO ENTREGA',
];

function api(items = [fila]) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/reporte-valija': () => ({ status: 200, body: { items } }),
  });
}

describe('ReporteValijaPage', () => {
  it('lists the rows with the ASP columns and opens the print view in its own window', async () => {
    const { calls } = api();
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    renderApp('/reporte-valija');

    expect(await screen.findByText('Ejecutivo Uno')).toBeInTheDocument();
    for (const titulo of TITULOS) {
      expect(screen.getByRole('columnheader', { name: titulo })).toBeInTheDocument();
    }
    expect(screen.getByText('1 registro')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(abrir).toHaveBeenCalledWith('/reporte-valija/imprimir', '_blank', 'popup=yes');
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('says so when there are no rows and does not offer printing', async () => {
    api([]);
    renderApp('/reporte-valija');

    expect(await screen.findByText(/No hay primeras inscripciones/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
  });
});

describe('ImprimirValijaPage', () => {
  it('shows only the list, without the common layout, and opens the print dialog', async () => {
    api();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/reporte-valija/imprimir');

    expect(await screen.findByText('Ejecutivo Uno')).toBeInTheDocument();
    for (const titulo of TITULOS) {
      expect(screen.getByRole('columnheader', { name: titulo })).toBeInTheDocument();
    }
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(imprimir).toHaveBeenCalledTimes(1);
    });
  });

  it('does not print an empty list', async () => {
    api([]);
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/reporte-valija/imprimir');

    expect(await screen.findByText(/No hay primeras inscripciones/)).toBeInTheDocument();
    expect(imprimir).not.toHaveBeenCalled();
  });
});
