import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

// No active client: the search covers every client.
const sesion = {
  ...sesionDePrueba,
  permisos: ['clientes.seleccionar', 'direcciones.ver'],
};

const pagina = {
  items: [
    {
      producto: 'T',
      productoNombre: 'Transferencia',
      nroOperacion: '7788',
      rut: '12345678-5',
      razonSocial: 'Persona de Prueba',
      direccion: 'Calle Falsa',
      numero: '123',
      complemento: 'Depto 4',
      comuna: 'Comuna',
      ciudad: 'Ciudad',
      contacto: '',
      telefonoContacto: '221234567',
      emailContacto: 'prueba@example.com',
    },
  ],
  total: 1,
  page: 1,
  pageSize: 50,
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/direcciones': () => ({ status: 200, body: pagina }),
  });
}

const llamadas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/direcciones').map((c) => c.search);

describe('BusquedaDireccionesPage', () => {
  it('does not search until a RUT or operation number is given', async () => {
    const { calls } = api();
    renderApp('/direcciones');

    expect(
      await screen.findByText('Ingrese el RUT o el N° de operación y presione Buscar.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByLabelText('RUT')).toHaveAccessibleDescription(
      'Ingrese el RUT o el N° de operación',
    );
    expect(llamadas(calls)).toHaveLength(0);
  });

  it('formats the RUT while typing and shows the addresses', async () => {
    const { calls } = api();
    const router = renderApp('/direcciones');
    const rut = await screen.findByLabelText('RUT');

    await userEvent.type(rut, '123456785');
    expect(rut).toHaveValue('12.345.678-5');
    await userEvent.keyboard('{F3}');

    expect(await screen.findByText('Calle Falsa')).toBeInTheDocument();
    expect(screen.getByText('prueba@example.com')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–1 de 1')).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.search).toBe('?rut=12.345.678-5');
    });
    expect(new URLSearchParams(llamadas(calls).at(-1)).get('rut')).toBe('12.345.678-5');
  });

  it('shows an invalid RUT under the field', async () => {
    const { calls } = api();
    renderApp('/direcciones');
    const rut = await screen.findByLabelText('RUT');

    await userEvent.type(rut, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => {
      expect(rut).toHaveAccessibleDescription('RUT no válido (ej.: 12.345.678-5)');
    });
    expect(llamadas(calls)).toHaveLength(0);
  });
});

describe('consulta de direcciones en la URL', () => {
  it('ignores invalid values and formats the RUT', () => {
    expect(leerConsulta(new URLSearchParams('rut=12&nroOperacion=a b&page=0'))).toEqual({
      page: 1,
      pageSize: 50,
    });
    expect(leerConsulta(new URLSearchParams('rut=123456785'))).toMatchObject({
      rut: '12.345.678-5',
    });
  });
});
