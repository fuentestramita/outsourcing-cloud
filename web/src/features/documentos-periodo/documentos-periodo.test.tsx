import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = (permisos: string[]) => ({
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', ...permisos],
});

const todos = [
  'liquidaciones.ver',
  'liquidaciones.editar',
  'liquidaciones.eliminar',
  'facturas.ver',
  'facturas.editar',
  'facturas.eliminar',
];

const liquidacion = {
  id: 9,
  producto: 'P',
  productoNombre: 'Primera Inscripción',
  mes: 6,
  ano: 2013,
  correlativos: '116, 117',
  nroFactura: '',
  pdf: 'P2_Liquidacion_062013',
};

const factura = { ...liquidacion, id: 4, nroFactura: '520', pdf: 'P2062013_520' };

const pagina = (item: typeof liquidacion) => ({
  items: [{ ...item, enlacePdf: { nombre: `${item.pdf}.pdf`, ref: 'ref-1' } }],
  total: 1,
  page: 1,
  pageSize: 50,
});

describe('Liquidaciones', () => {
  it('lists with filters, one toolbar on top and no invoice column', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion(todos) }),
      'GET /api/liquidaciones': () => ({ status: 200, body: pagina(liquidacion) }),
    });
    renderApp('/liquidaciones');

    expect(await screen.findByRole('link', { name: 'Primera Inscripción' })).toHaveAttribute(
      'href',
      '/liquidaciones/9',
    );
    expect(screen.getAllByText('Junio').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2013').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', {
        name: 'Abrir P2_Liquidacion_062013.pdf (se abre en otra pestaña)',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–1 de 1')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(
      within(screen.getByRole('toolbar')).getByRole('button', { name: /Agregar liquidación/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Nro.Factura' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('N° factura')).not.toBeInTheDocument();
  });

  it('opens read-only for a profile without editar', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion(['liquidaciones.ver']) }),
      'GET /api/liquidaciones/9': () => ({ status: 200, body: liquidacion }),
    });
    renderApp('/liquidaciones/9');

    expect(await screen.findByRole('heading', { level: 1, name: 'Liquidación' })).toBeVisible();
    expect(screen.getByLabelText('Correlativos')).toHaveValue('116, 117');
    expect(screen.getByLabelText('Correlativos')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: /Guardar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();
  });
});

describe('Facturas', () => {
  it('opens the new invoice form from the Agregar factura button', async () => {
    fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion(todos) }),
      'GET /api/facturas': () => ({ status: 200, body: pagina(factura) }),
    });
    const router = renderApp('/facturas');

    await userEvent.click(await screen.findByRole('button', { name: /Agregar factura/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Nueva factura' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/facturas/nueva');
    expect(screen.getByLabelText(/^N° factura/)).toHaveValue('');
    expect(screen.getAllByRole('button', { name: /Guardar/ })).toHaveLength(2);
  });

  it('sends the invoice number filter to the API', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion(todos) }),
      'GET /api/facturas': () => ({ status: 200, body: pagina(factura) }),
    });
    const router = renderApp('/facturas');
    expect(await screen.findByRole('columnheader', { name: 'Nro.Factura' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('N° factura'), '520');
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe('?nroFactura=520');
      const ultima = calls.filter((c) => c.key === 'GET /api/facturas').at(-1);
      expect(new URLSearchParams(ultima?.search).get('nroFactura')).toBe('520');
    });
  });

  it('requires the invoice number and saves with numbers for month and year', async () => {
    const { calls } = fakeApi({
      'GET /api/auth/me': () => ({ status: 200, body: sesion(todos) }),
      'GET /api/facturas/4': () => ({ status: 200, body: factura }),
      'PUT /api/facturas/4': () => ({ status: 200, body: factura }),
      'GET /api/facturas': () => ({ status: 200, body: pagina(factura) }),
    });
    const router = renderApp('/facturas/4');

    const numero = await screen.findByLabelText(/^N° factura/);
    await userEvent.clear(numero);
    const barra = screen.getByRole('toolbar', { name: 'Acciones (final)' });
    await userEvent.click(within(barra).getByRole('button', { name: /Guardar/ }));
    expect(numero).toHaveAccessibleDescription('Ingrese el número de factura');
    expect(calls.some((c) => c.key === 'PUT /api/facturas/4')).toBe(false);

    await userEvent.type(numero, '521');
    await userEvent.click(within(barra).getByRole('button', { name: /Guardar/ }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/facturas');
    });
    expect(calls.find((c) => c.key === 'PUT /api/facturas/4')?.body).toEqual({
      producto: 'P',
      mes: 6,
      ano: 2013,
      correlativos: '116, 117',
      nroFactura: '521',
    });
  });
});
