import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { opcionesAnoDvd } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'generaDvd.generar'],
};

function api(zip: { registros: number; archivos: number; descarga: unknown }) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/genera-dvd/excel': () => ({ status: 200, body: {} }),
    'POST /api/genera-dvd/zip': () => ({ status: 200, body: zip }),
  });
}

function ventanaFalsa() {
  const ventana = { opener: {} as unknown, close: vi.fn() };
  vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
  return ventana;
}

const hoy = new Date();

describe('GeneraDvdPage', () => {
  it('records the screen and downloads the Excel with the filters', async () => {
    const { calls } = api({ registros: 0, archivos: 0, descarga: null });
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:archivo'),
        revokeObjectURL: vi.fn(),
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    renderApp('/genera-dvd');

    await userEvent.type(await screen.findByLabelText('Correlativo entrega desde'), '7');
    await userEvent.click(screen.getByRole('button', { name: /Descargar Excel/ }));

    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });
    expect(calls.find((c) => c.key === 'POST /api/digitacion')?.body).toEqual({
      pantalla: 'generaDvd',
    });
    const excel = calls.find((c) => c.key === 'GET /api/genera-dvd/excel');
    expect(Object.fromEntries(new URLSearchParams(excel?.search))).toEqual({
      producto: 'P',
      mes: String(hoy.getMonth() + 1),
      ano: String(hoy.getFullYear()),
      correlativoInicio: '7',
    });
  });

  it('posts the ZIP token to the file server in a new tab and says how many PDFs', async () => {
    const ventana = ventanaFalsa();
    const enviados: { action: string; token: string | null }[] = [];
    vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement,
    ) {
      enviados.push({ action: this.action, token: new FormData(this).get('t') as string | null });
    });
    const { calls } = api({
      registros: 1242,
      archivos: 1200,
      descarga: { url: 'https://files.test/api/archivo/v2/zip', token: 'zip-1' },
    });
    renderApp('/genera-dvd');

    await userEvent.click(await screen.findByRole('button', { name: /Descargar PDF \(ZIP\)/ }));

    expect(
      await screen.findAllByText('Se descargan 1.200 PDF de 1.242 registros.'),
    ).not.toHaveLength(0);
    expect(enviados).toEqual([{ action: 'https://files.test/api/archivo/v2/zip', token: 'zip-1' }]);
    expect(ventana.close).not.toHaveBeenCalled();
    expect(calls.find((c) => c.key === 'POST /api/genera-dvd/zip')?.body).toEqual({
      producto: 'P',
      mes: String(hoy.getMonth() + 1),
      ano: String(hoy.getFullYear()),
    });
  });

  it('closes the tab when there is no PDF', async () => {
    const ventana = ventanaFalsa();
    api({ registros: 3, archivos: 0, descarga: null });
    renderApp('/genera-dvd');

    await userEvent.click(await screen.findByRole('button', { name: /Descargar PDF \(ZIP\)/ }));

    expect(
      await screen.findAllByText('No hay PDF para los registros encontrados (3).'),
    ).not.toHaveLength(0);
    expect(ventana.close).toHaveBeenCalled();
  });

  it('shows the error under the field and does not call the API', async () => {
    const open = vi.spyOn(window, 'open');
    const { calls } = api({ registros: 0, archivos: 0, descarga: null });
    renderApp('/genera-dvd');

    await userEvent.type(await screen.findByLabelText('Correlativo entrega hasta'), '3');
    await userEvent.click(screen.getByRole('button', { name: /Descargar PDF \(ZIP\)/ }));

    expect(await screen.findByText('Ingrese el correlativo inicial')).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
    expect(calls.some((c) => c.key.includes('genera-dvd'))).toBe(false);
  });

  it('offers the years of the ASP: next year down to 2008, then Todos', () => {
    const opciones = opcionesAnoDvd(new Date(2026, 5, 1));
    expect(opciones[0]).toEqual({ value: '2027', label: '2027' });
    expect(opciones.at(-2)).toEqual({ value: '2008', label: '2008' });
    expect(opciones.at(-1)).toEqual({ value: '-1', label: 'Todos' });
  });
});
