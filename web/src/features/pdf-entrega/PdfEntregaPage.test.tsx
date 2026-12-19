import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { leerConsulta } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'pdfEntrega.ver'],
};

function api(enlace: { nombre: string; ref: string } | null) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/pdf-entrega': () => ({
      status: 200,
      body: { nombre: 'TE13-2025.pdf', enlace },
    }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/pdf-entrega').map((c) => c.search);

describe('PdfEntregaPage', () => {
  it('searches with the filters, keeps them in the URL and links the PDF', async () => {
    const { calls } = api({ nombre: 'TE13-2025.pdf', ref: 'ref-13' });
    const router = renderApp('/pdf-entrega');

    const nro = await screen.findByLabelText('Nro. entrega *');
    expect(nro).toHaveFocus();
    expect(busquedas(calls)).toHaveLength(0);
    expect(calls.find((c) => c.key === 'POST /api/digitacion')?.body).toEqual({
      pantalla: 'pdfEntrega',
    });

    await userEvent.click(screen.getByLabelText('Producto'));
    await userEvent.click(await screen.findByTitle('Transferencia'));
    await userEvent.type(nro, '13');
    await userEvent.keyboard('{F3}');

    const ano = String(new Date().getFullYear());
    await waitFor(() => {
      expect(router.state.location.search).toBe(`?producto=T&nroEntrega=13&ano=${ano}`);
    });
    expect(
      await screen.findByRole('button', { name: /^Abrir TE13-2025\.pdf/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('PDF entrega')).toHaveValue('TE13-2025.pdf');
    expect(Object.fromEntries(new URLSearchParams(busquedas(calls).at(-1)))).toEqual({
      producto: 'T',
      nroEntrega: '13',
      ano,
    });
  });

  it('says so when the client has no PDF for that delivery', async () => {
    api(null);
    renderApp('/pdf-entrega?producto=T&nroEntrega=13&ano=2025');

    expect(
      await screen.findByText(
        'No existe PDF de entrega para el cliente Banco Zeta (TE13-2025.pdf).',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /TE13-2025/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Nro. entrega *')).toHaveValue('13');
  });

  it('shows the error under the field and does not search', async () => {
    const { calls } = api(null);
    renderApp('/pdf-entrega');

    await userEvent.type(await screen.findByLabelText('Nro. entrega *'), '1a');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByLabelText('Nro. entrega *')).toHaveAccessibleDescription(
      'Ingrese un número de hasta 6 dígitos',
    );
    expect(busquedas(calls)).toHaveLength(0);
  });
});

describe('consulta en la URL', () => {
  it('needs a product, a number and a valid year', () => {
    const hoy = new Date(2026, 5, 1);
    const leer = (q: string) => leerConsulta(new URLSearchParams(q), hoy);
    expect(leer('producto=D&nroEntrega=7&ano=2024')).toEqual({
      producto: 'D',
      nroEntrega: '7',
      ano: '2024',
    });
    expect(leer('producto=C&nroEntrega=7&ano=2024')).toBeNull();
    expect(leer('producto=P&nroEntrega=x&ano=2024')).toBeNull();
    expect(leer('producto=P&nroEntrega=7&ano=2007')).toBeNull();
    expect(leer('producto=P&nroEntrega=7&ano=2027')).toBeNull();
    expect(leer('')).toBeNull();
  });
});
