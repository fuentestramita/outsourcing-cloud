import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const ANO = new Date().getFullYear();

const conPermisos = (...permisos: string[]) => ({ ...sesionDePrueba, permisos });
const perfil0 = conPermisos('flujoCaja.ver', 'flujoCaja.resultados', 'flujoCaja.editar');
const perfil3 = conPermisos('flujoCaja.ver', 'flujoCaja.editar');
const perfil4 = conPermisos('flujoCaja.ver');

const resumen = (celda: number) => ({
  filas: ['Primera', 'Mera Tenencia', 'Transferencia', 'Alzamiento', 'Reingreso'].map(
    (producto, i) => ({ producto, celdas: [i === 0 ? celda : null], total: i === 0 ? celda : 0 }),
  ),
  totales: [celda],
  totalesMes: [celda],
  total: celda,
});

const reporte = {
  meses: [3],
  clientes: [{ id: 1, nombre: 'Alfa' }],
  servicio: resumen(60_000),
  reembolso: resumen(700),
  productos: [
    {
      titulo: 'Primera Inscripción',
      columnas: [
        { clave: 'servicioTramita', titulo: 'Servicio Tramita', decimales: 0 },
        { clave: 'despachoCorreo', titulo: 'Despacho Correo', decimales: 2 },
      ],
      filas: [
        {
          numero: 1,
          cliente: 'Alfa',
          mes: 3,
          valores: { servicioTramita: 62_000, despachoCorreo: 3100.5 },
        },
      ],
      totales: { servicioTramita: 62_000, despachoCorreo: 3100.5 },
      total: 65_100.5,
    },
  ],
};

const costos = {
  costos: [
    { id: 1, nombre: 'Arriendo', montos: [1000, 2000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { id: 2, nombre: 'Luz', montos: Array.from({ length: 12 }, () => 0) },
  ],
};

function api(sesion: object) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/flujo-caja/clientes': () => ({
      status: 200,
      body: { items: [{ id: 1, nombre: 'Alfa' }] },
    }),
    'GET /api/flujo-caja/reporte': () => ({ status: 200, body: reporte }),
    'GET /api/flujo-caja/costos': () => ({ status: 200, body: costos }),
    'PUT /api/flujo-caja/costos': () => ({ status: 200, body: { grabados: 1 } }),
    'PUT /api/flujo-caja/uf': () => ({ status: 204 }),
  });
}

interface Llamada {
  key: string;
  search: string;
  body: unknown;
}
const llamadas = (calls: Llamada[], key: string) => calls.filter((c) => c.key === key);

describe('FlujoCajaPage', () => {
  it('stores the UF and shows the report to profile 0', async () => {
    const { calls } = api(perfil0);
    renderApp('/flujo-caja');

    expect(await screen.findByRole('heading', { name: 'Flujo de caja' })).toBeInTheDocument();
    expect(
      screen.getByText('Ingrese el valor UF y presione Buscar para ver el flujo de caja.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      await screen.findByText('Debe ingresar Valor UF al último día del mes'),
    ).toBeInTheDocument();
    expect(llamadas(calls, 'PUT /api/flujo-caja/uf')).toHaveLength(0);

    await userEvent.type(screen.getByLabelText(/^UF Periodo/), '37.512,45');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    const servicio = await screen.findByRole('region', { name: 'Valores Servicio' });
    expect(llamadas(calls, 'PUT /api/flujo-caja/uf')[0]).toMatchObject({
      body: { mes: -1, ano: ANO, valor: 37_512.45 },
    });
    const busqueda = llamadas(calls, 'GET /api/flujo-caja/reporte')[0];
    expect(new URLSearchParams(busqueda?.search).get('uf')).toBe('37512.45');

    expect(within(servicio).getByRole('columnheader', { name: 'Marzo' })).toBeInTheDocument();
    expect(within(servicio).getByRole('columnheader', { name: 'Alfa' })).toBeInTheDocument();
    expect(within(servicio).getAllByText('60.000').length).toBeGreaterThan(0);
    const detalle = screen.getByRole('region', { name: 'Primera Inscripción' });
    expect(within(detalle).getAllByText('3.100,50').length).toBeGreaterThan(0);
    expect(within(detalle).getByText('65.101')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar a Excel/ })).toBeInTheDocument();
  });

  it('lets profile 3 save the costs, without the report', async () => {
    const { calls } = api(perfil3);
    renderApp('/flujo-caja');

    const marzo = await screen.findByRole('textbox', { name: 'Arriendo, Marzo' });
    expect(screen.queryByLabelText(/^Cliente/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Exportar/ })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Arriendo, Febrero' })).toHaveValue('2.000');

    await userEvent.type(marzo, '1500000');
    expect(marzo).toHaveValue('1.500.000');
    expect(screen.getByText('1.503.000')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Grabar Costos Mensuales/ }));
    await waitFor(() => {
      expect(llamadas(calls, 'PUT /api/flujo-caja/costos')).toHaveLength(1);
    });
    expect(llamadas(calls, 'PUT /api/flujo-caja/costos')[0]?.body).toEqual({
      ano: ANO,
      costos: [
        { id: 1, montos: [1000, 2000, 1_500_000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { id: 2, montos: Array.from({ length: 12 }, () => 0) },
      ],
    });
    expect(llamadas(calls, 'GET /api/flujo-caja/reporte')).toHaveLength(0);
  });

  it('shows profile 4 the costs read-only', async () => {
    const { calls } = api(perfil4);
    renderApp('/flujo-caja');

    const celda = await screen.findByRole('textbox', { name: 'Arriendo, Enero' });
    expect(celda).toHaveAttribute('readonly');
    expect(celda).toHaveValue('1.000');
    expect(screen.queryByLabelText(/^UF Periodo/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Grabar/ })).not.toBeInTheDocument();
    expect(screen.getByText('Costos adicionales mensuales del año.')).toBeInTheDocument();
    expect(llamadas(calls, 'GET /api/flujo-caja/clientes')).toHaveLength(0);
  });
});
