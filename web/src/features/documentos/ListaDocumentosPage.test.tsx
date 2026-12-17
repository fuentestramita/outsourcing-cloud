import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { leerConsulta } from './consulta-url';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Prueba' },
  permisos: ['clientes.seleccionar', 'documentos.ver', 'documentos.editar', 'documentos.eliminar'],
};

const documento = (id: number, nroOperacion: string, estadoEntrega = false) => ({
  id,
  rutCliente: '12345678-5',
  nroOperacion,
  fechaRecepcionBanco: '05/03/2024',
  codigoDespachoCorreo: '',
  claveCorreo: '',
  estadoEntrega,
  observacion: '',
  chileExpress: false,
  pdfDespachoCorreo: id === 9 ? 'D2000000000009.pdf' : null,
  pdfChileExpress: null,
  enlaceDespachoCorreo: id === 9 ? { nombre: 'D2000000000009.pdf', ref: 'ref-9' } : null,
  enlaceChileExpress: null,
});

const pagina = {
  items: [documento(9, 'OP9', true), documento(8, '')],
  total: 2,
  page: 1,
  pageSize: 50,
};

function api(conSesion = sesion) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: conSesion }),
    'GET /api/documentos': () => ({ status: 200, body: pagina }),
    'POST /api/documentos/asignar-chileexpress': () => ({
      status: 200,
      body: { actualizados: 1 },
    }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/documentos').map((c) => c.search);

describe('ListaDocumentosPage', () => {
  it('lists the documents with links to the form and the delivery state as text', async () => {
    api();
    renderApp('/documentos');

    expect(await screen.findByRole('link', { name: 'OP9' })).toHaveAttribute(
      'href',
      '/documentos/9',
    );
    expect(screen.getByRole('link', { name: 'Sin N° operación' })).toHaveAttribute(
      'href',
      '/documentos/8',
    );
    expect(screen.getByText('Entrega Efectuada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Abrir D2000000000009\.pdf/ })).toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument();
    // List screens have their buttons only on top.
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
  });

  it('sends the filters to the API and keeps them in the URL', async () => {
    const { calls } = api();
    const router = renderApp('/documentos');

    await userEvent.type(await screen.findByLabelText('RUT cliente'), '123456785');
    await userEvent.type(screen.getByLabelText('Recepción desde'), '01032024');
    await userEvent.click(screen.getByLabelText('Estado'));
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe(
        '?rut=12.345.678-5&soloEntregados=true&desde=01%2F03%2F2024',
      );
    });
    await waitFor(() => {
      const ultima = new URLSearchParams(busquedas(calls).at(-1));
      expect(ultima.get('rut')).toBe('12.345.678-5');
      expect(ultima.get('soloEntregados')).toBe('true');
      expect(ultima.get('desde')).toBe('01/03/2024');
    });
  });

  it('assigns the ChileExpress code to the selected rows after confirming', async () => {
    const { calls } = api();
    renderApp('/documentos');

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar OP9' }));
    await userEvent.type(screen.getByLabelText('Código ChileExpress'), '00123');
    await userEvent.click(screen.getByRole('button', { name: 'Asignar a 1 seleccionado(s)' }));

    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('se quitará la marca "Excel ChilExpress"');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar' }));

    await waitFor(() => {
      expect(
        calls.find((c) => c.key === 'POST /api/documentos/asignar-chileexpress')?.body,
      ).toEqual({ ids: [9], claveCorreo: '00123' });
    });
  });

  it('hides creating and assigning without the edit permission', async () => {
    api({ ...sesion, permisos: ['clientes.seleccionar', 'documentos.ver'] });
    renderApp('/documentos');

    expect(await screen.findByRole('link', { name: 'OP9' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nuevo/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Código ChileExpress')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Seleccionar OP9' })).not.toBeInTheDocument();
  });
});

describe('consulta de documentos en la URL', () => {
  it('ignores invalid values', () => {
    expect(
      leerConsulta(new URLSearchParams('rut=12&desde=31/02/2024&soloEntregados=si&page=0')),
    ).toEqual({ page: 1, pageSize: 50 });
    expect(leerConsulta(new URLSearchParams('rut=123456785&soloEntregados=true'))).toMatchObject({
      rut: '12.345.678-5',
      soloEntregados: true,
    });
  });
});
