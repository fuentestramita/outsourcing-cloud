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
  cliente: { id: 2, nombre: 'Zeta' },
  permisos: ['clientes.seleccionar', 'cargaBanco.cargar'],
};

const resultado = {
  producto: 'M',
  filas: 4,
  cargadas: 1,
  omitidas: 1,
  duplicados: {
    forzable: true,
    titulos: ['PPU', 'Rut'],
    filas: [{ fila: 3, valores: ['BCDF12', '1-9'] }],
  },
  errores: [{ fila: 5, mensaje: 'Columna K (Fecha): "x" no es un número' }],
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'POST /api/carga-banco': () => ({ status: 200, body: resultado }),
  });
}

const excel = () =>
  new File(['PK'], 'banco.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

async function elegirProducto(user: ReturnType<typeof userEvent.setup>, texto: string) {
  await user.click(await screen.findByLabelText(/^Producto/));
  await user.click(await screen.findByTitle(texto));
}

describe('CargaBancoPage', () => {
  it('requires the product and the file', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/carga-banco');

    await screen.findByLabelText(/^Archivo a Cargar/);
    await user.keyboard('{Control>}g{/Control}');

    expect(await screen.findByText('Seleccione el producto')).toBeInTheDocument();
    expect(screen.getByText('Seleccione un archivo Excel (.xls o .xlsx)')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/carga-banco')).toBe(false);
  });

  it('rejects a file that is not Excel', async () => {
    api();
    const user = userEvent.setup({ applyAccept: false });
    renderApp('/carga-banco');

    await elegirProducto(user, 'Mera Tenencia');
    await user.upload(screen.getByLabelText(/^Archivo a Cargar/), new File(['a'], 'datos.csv'));
    await user.keyboard('{Control>}g{/Control}');

    expect(await screen.findByText('El archivo debe ser .xls o .xlsx')).toBeInTheDocument();
  });

  it('loads the file and then the marked duplicates', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/carga-banco');

    await elegirProducto(user, 'Mera Tenencia');
    await user.upload(screen.getByLabelText(/^Archivo a Cargar/), excel());
    await user.keyboard('{Control>}g{/Control}');

    expect(await screen.findByRole('heading', { name: 'Resultado' })).toBeInTheDocument();
    expect(
      screen.getAllByText(
        'El archivo fue cargado Correctamente, Pero Hay 1 Registros Duplicados. 1 fila(s) con error.',
      ),
    ).not.toHaveLength(0);
    expect(screen.getByText('Columna K (Fecha): "x" no es un número')).toBeInTheDocument();
    expect(screen.getByText('BCDF12')).toBeInTheDocument();

    const envio = calls.find((c) => c.key === 'POST /api/carga-banco');
    expect(envio?.body).toMatchObject({ producto: 'M' });
    expect((envio?.body as { archivo: File }).archivo.name).toBe('banco.xlsx');

    await user.click(screen.getByRole('checkbox', { name: 'Marcar fila 3' }));
    await user.click(screen.getByRole('button', { name: 'Cargar Marcados' }));

    await waitFor(() => {
      expect(calls.filter((c) => c.key === 'POST /api/carga-banco')).toHaveLength(2);
    });
    const forzado = calls.filter((c) => c.key === 'POST /api/carga-banco')[1];
    expect(forzado?.body).toMatchObject({ producto: 'M', forzar: '[3]' });
  });
});
