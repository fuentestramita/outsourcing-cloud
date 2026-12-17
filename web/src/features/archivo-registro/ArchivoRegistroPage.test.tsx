import { screen, waitFor, within } from '@testing-library/react';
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
  permisos: ['clientes.seleccionar', 'archivoRegistro.generar'],
};

const fila = {
  id: 10,
  enviado: false,
  ppu: 'BCDF12-3',
  rutPropietarioActual: '1234567-8',
  tituloMeraTenencia: '01',
  calidadMeraTenencia: '03',
  rutMeroTenedor: '9876543-2',
  tipoDocumento: '2',
  naturalezaDocumento: '1',
  nroDocumento: '4567',
  fechaDocumento: '20160315',
  lugarDocumento: 'SANTIAGO',
  autorizanteDocumento: 'NOTARIO UNO',
  tribunal: '',
  anoCausa: '0000',
};

function api(generar = { status: 200, body: {} as unknown }) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    'GET /api/archivo-registro': (_body, search) => ({
      status: 200,
      body: {
        ultimoCorrelativo: 41,
        items:
          search.get('correlativo') === '42'
            ? [{ ...fila, id: 20, ppu: 'ENVI42-1', enviado: true }]
            : [fila, { ...fila, id: 11, ppu: 'ZZZZ99-9', enviado: true }],
      },
    }),
    'POST /api/archivo-registro/vista-previa': () => ({
      status: 200,
      body: { lineas: 1, texto: 'BCDF12012345678...\r\n' },
    }),
    'POST /api/archivo-registro/generar': () => generar,
    'GET /api/archivo-registro/envios/42': () => ({ status: 200, body: {} }),
  });
}

function stubDescarga() {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:archivo'),
      revokeObjectURL: vi.fn(),
    }),
  );
  return vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
}

describe('ArchivoRegistroPage', () => {
  it('checks the rows not sent yet, as the ASP, and registers the digitación', async () => {
    const { calls } = api();
    renderApp('/archivo-registro');

    expect(await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Enviar ZZZZ99-9' })).not.toBeChecked();
    expect(screen.getByText('Ya enviado')).toBeInTheDocument();
    expect(screen.getByText('1 de 2 trámite(s) seleccionado(s)')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'T.M.T.' })).toBeInTheDocument();
    await waitFor(() => {
      expect(calls.find((c) => c.key === 'POST /api/digitacion')?.body).toEqual({
        pantalla: 'archivoRegistro',
      });
    });
  });

  it('requires a correlative above the last one', async () => {
    const { calls } = api();
    renderApp('/archivo-registro');
    await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' });

    await userEvent.type(screen.getByLabelText(/Nuevo Correlativo/), '41');
    await userEvent.click(screen.getByRole('button', { name: /Generar Archivo/ }));

    expect(await screen.findByText('El Nro Correlativo debe ser mayor a 41')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/archivo-registro/vista-previa')).toBe(false);
  });

  it('shows the preview and generates the file only on confirm', async () => {
    const click = stubDescarga();
    const { calls } = api();
    renderApp('/archivo-registro');
    await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' });

    await userEvent.type(screen.getByLabelText(/Nuevo Correlativo/), '42');
    await userEvent.click(screen.getByRole('button', { name: /Generar Archivo/ }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByLabelText('Contenido del archivo')).toHaveValue(
      // A textarea value normalizes CRLF to LF.
      'BCDF12012345678...\n',
    );
    expect(calls.find((c) => c.key === 'POST /api/archivo-registro/vista-previa')?.body).toEqual({
      ids: [10],
    });
    expect(calls.some((c) => c.key === 'POST /api/archivo-registro/generar')).toBe(false);

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });
    expect(calls.find((c) => c.key === 'POST /api/archivo-registro/generar')?.body).toEqual({
      ids: [10],
      correlativo: 42,
    });
  });

  it('shows the API error when the correlative was taken meanwhile', async () => {
    api({
      status: 409,
      body: {
        error: { code: 'CORRELATIVO_INVALIDO', message: 'El Nro Correlativo debe ser mayor a 42' },
      },
    });
    renderApp('/archivo-registro');
    await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' });

    await userEvent.type(screen.getByLabelText(/Nuevo Correlativo/), '42');
    await userEvent.click(screen.getByRole('button', { name: /Generar Archivo/ }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirmar' }),
    );

    expect(
      (await screen.findAllByText('El Nro Correlativo debe ser mayor a 42')).length,
    ).toBeGreaterThan(0);
  });

  it('filters by the correlative of a send and downloads it again without marking', async () => {
    const click = stubDescarga();
    const { calls } = api();
    renderApp('/archivo-registro');
    await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' });

    await userEvent.type(screen.getByLabelText(/Correlativo Envio/), '42');
    await userEvent.click(screen.getByRole('button', { name: /Buscar/ }));

    expect(await screen.findByText('ENVI42-1')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Nuevo Correlativo/)).not.toBeInTheDocument();
    const anio = String(new Date().getFullYear());
    expect(
      calls.some(
        (c) => c.key === 'GET /api/archivo-registro' && c.search === `?correlativo=42&ano=${anio}`,
      ),
    ).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: /Descargar Archivo/ }));
    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });
    expect(calls.find((c) => c.key === 'GET /api/archivo-registro/envios/42')?.search).toBe(
      `?ano=${anio}`,
    );
    expect(calls.some((c) => c.key === 'POST /api/archivo-registro/generar')).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(await screen.findByRole('checkbox', { name: 'Enviar BCDF12-3' })).toBeChecked();
  });
});
