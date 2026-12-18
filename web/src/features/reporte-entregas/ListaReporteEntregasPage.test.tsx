import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { escribirConsulta, leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'reporteEntregas.ver'],
};

const pagina = {
  items: [
    {
      id: 900,
      numero: 1,
      correlativo: '315/2025',
      ppu: 'BCDF12-9',
      fechaRecepcion: '05/03/2025',
      fechaEntrega: '20/03/2025',
      nroFactura: '68947',
      nroOperacion: '7788',
    },
  ],
  total: 1,
  page: 1,
  pageSize: 50,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/reporte-entregas': () => ({ status: 200, body: pagina }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/reporte-entregas').map((c) => c.search);

describe('ListaReporteEntregasPage', () => {
  it('does not search until a delivery number or a date is given, as the ASP', async () => {
    const { calls } = api();
    renderApp('/reporte-entregas');

    expect(await screen.findByText(/Ingrese Nro.Entrega, Fecha Entrega/)).toBeInTheDocument();
    await userEvent.keyboard('{F3}');
    expect(
      await screen.findByText('Ingrese Nro.Entrega, Fecha Entrega o Fecha Recepción Banco'),
    ).toBeInTheDocument();
    expect(busquedas(calls)).toHaveLength(0);
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('sends the filters to the API, keeps them in the URL and shows the ASP columns', async () => {
    const { calls } = api();
    const router = renderApp('/reporte-entregas');

    await userEvent.type(await screen.findByLabelText('Nro.Entrega'), '315');
    await userEvent.type(screen.getByLabelText('Fecha Entrega'), '20032025');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => {
      expect(router.state.location.search).toBe('?nroEntrega=315&fechaEntrega=20%2F03%2F2025');
    });
    expect(await screen.findByText('BCDF12-9')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Correlativo/Ano' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Fecha Entrega' })).toBeInTheDocument();
    const ultima = new URLSearchParams(busquedas(calls).at(-1));
    expect(ultima.get('producto')).toBe('P');
    expect(ultima.get('ano')).toBe(String(new Date().getFullYear()));
    expect(ultima.get('nroEntrega')).toBe('315');
  });

  it('hides "Fecha Entrega" for the other products', async () => {
    api();
    renderApp('/reporte-entregas?producto=T&ano=todos&nroEntrega=4');

    expect(await screen.findByText('BCDF12-9')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Fecha Entrega' })).not.toBeInTheDocument();
  });
});

const hoja = {
  titulo: 'Transferencia',
  numero: '4-2025',
  cliente: 'BANCO ZETA',
  fecha: '18/12/2026',
  observaciones: 'Faltan placas',
  horizontal: true,
  columnas: [
    { titulo: '#', ancho: 4 },
    { titulo: 'PATENTE', ancho: 8 },
    { titulo: 'VALOR NOTARIA', ancho: 8 },
    { titulo: 'OBSERVACIONES', ancho: 8 },
  ],
  paginas: [
    {
      filas: [
        ['1', 'BCDF12-9', '2500', 'Transferencia'],
        ['2', '', '', ''],
      ],
      totales: [{ etiqueta: 'Total Final', celdas: ['2.500', '7.000'] }],
    },
  ],
};

describe('Generar Word e Imprimir', () => {
  const buscar = async (ruta: string) => {
    const { calls } = api();
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    renderApp(ruta);
    await screen.findByText('BCDF12-9');
    return { calls, abrir };
  };

  it('opens the sheet and asks for the Word of the delivery searched', async () => {
    const { calls, abrir } = await buscar('/reporte-entregas?producto=T&ano=2025&nroEntrega=4');

    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(abrir).toHaveBeenCalledWith('/reporte-entregas/imprimir/T/2025/4', '_blank', 'noopener');
    await userEvent.click(screen.getByRole('button', { name: /Generar Word/ }));
    await waitFor(() => {
      expect(calls.some((c) => c.key === 'GET /api/reporte-entregas/T/2025/4/word')).toBe(true);
    });
    // The fake API has no such file: its message is shown.
    expect(await screen.findByText('No encontrado')).toBeInTheDocument();
  });

  it('needs a delivery number and one year', async () => {
    const { calls, abrir } = await buscar('/reporte-entregas?ano=todos&nroEntrega=4');

    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    await userEvent.click(screen.getByRole('button', { name: /Generar Word/ }));
    expect((await screen.findAllByText(/Busque por Nro.Entrega/)).length).toBeGreaterThan(0);
    expect(abrir).not.toHaveBeenCalled();
    expect(calls.some((c) => c.key.endsWith('/word'))).toBe(false);
  });

  it('prints the sheet the API sends, outside the common layout', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion }),
      'GET /api/reporte-entregas/T/2025/4': () => ({ status: 200, body: hoja }),
    });
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/reporte-entregas/imprimir/T/2025/4');

    expect(
      await screen.findByRole('heading', { name: /Entrega Documentos\s*Transferencia/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByText('4-2025')).toBeInTheDocument();
    expect(screen.getByText('Faltan placas')).toBeInTheDocument();
    const pagina = screen.getByRole('region', { name: 'Página 1' });
    expect(within(pagina).getAllByRole('row')).toHaveLength(1 + 2 + 1);
    expect(within(pagina).getByRole('rowheader', { name: 'Total Final' })).toHaveAttribute(
      'colspan',
      '2',
    );
    expect(imprimir).toHaveBeenCalled();
  });
});

describe('consulta-url', () => {
  const hoy = new Date(2026, 5, 1);

  it('ignores invalid values and leaves the defaults out of the URL', () => {
    const consulta = leerConsulta(
      new URLSearchParams('producto=M&ano=1990&nroEntrega=x&fechaRecepcion=31/02/2025&page=0'),
      hoy,
    );
    expect(consulta).toEqual({ producto: 'P', ano: 2026, page: 1, pageSize: 50 });
    expect(escribirConsulta({ ...consulta, ano: 'todos', nroEntrega: 7 }, hoy)).toEqual({
      ano: 'todos',
      nroEntrega: '7',
    });
  });
});
