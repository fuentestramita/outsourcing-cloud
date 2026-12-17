import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Prueba' },
  permisos: ['clientes.seleccionar', 'documentos.ver', 'documentos.editar', 'documentos.eliminar'],
};

const documento = {
  id: 7,
  origen: 'BANCO',
  nroOperacion: 'OP7',
  fechaRecepcionBanco: '05/03/2024',
  rutCliente: '12345678-5',
  razonSocial: 'Empresa Prueba',
  direccion: 'Calle Uno',
  numero: '10',
  complemento: '',
  comuna: 'Comuna',
  ciudad: 'Ciudad',
  contacto: '',
  telefono: '',
  email: '',
  contratoLeasing: true,
  cuponera: false,
  escrituras: false,
  modificacion: false,
  imprimirParaDespacho: true,
  chileExpress: false,
  estadoEntrega: false,
  observacionCorreoId: null,
  claveCorreo: '',
  fechaEntregaChilexpress: '',
  codigoDespachoCorreo: 'D2000000000007',
  fechaDigitado: '01/03/2024',
  fechaEntrega: '',
  pdfEntrega: 'D2000000000007.pdf',
  pdfChileExpress: null,
};

function api(extra: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/documentos/7': () => ({ status: 200, body: documento }),
    'GET /api/documentos/7/archivos': () => ({
      status: 200,
      body: { pdfEntrega: { nombre: 'D2000000000007.pdf', ref: 'ref-7' }, pdfChileExpress: null },
    }),
    'GET /api/documentos/observaciones': () => ({
      status: 200,
      body: { items: [{ id: 3, texto: 'Dirección incorrecta' }] },
    }),
    'PUT /api/documentos/7': (body) => ({
      status: 200,
      body: { ...documento, ...(body as object) },
    }),
    ...extra,
  });
}

describe('DocumentoPage', () => {
  it('shows the document with labels, read-only fields and the buttons above and below', async () => {
    api();
    renderApp('/documentos/7');

    expect(await screen.findByLabelText('N° operación *')).toHaveValue('OP7');
    expect(screen.getByLabelText('RUT cliente')).toHaveValue('12.345.678-5');
    expect(screen.getByLabelText('Contrato leasing')).toBeChecked();
    expect(screen.getByLabelText('Código despacho correo')).toHaveAttribute('readonly');
    const despacho = screen.getByRole('group', { name: 'Despacho correo' });
    expect(await within(despacho).findByDisplayValue('D2000000000007.pdf')).toHaveAccessibleName(
      'PDF entrega',
    );
    expect(
      within(despacho).getByRole('button', { name: /^Abrir D2000000000007\.pdf/ }),
    ).toBeInTheDocument();
    expect(within(despacho).getByLabelText('PDF ChileExpress')).toHaveValue('');
    // The four dispatch blocks of the ASP are shown, empty and read-only.
    const placas = screen.getByRole('group', { name: 'Despacho 1 placas' });
    expect(within(placas).getByLabelText('Origen')).toHaveValue('');
    expect(within(placas).getByLabelText('Origen')).toHaveAttribute('readonly');
    expect(screen.getByRole('group', { name: 'Despacho 4 contrato' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Guardar/ })).toHaveLength(2);
  });

  it('saves the changes without the read-only fields', async () => {
    const { calls } = api();
    renderApp('/documentos/7');

    const contacto = await screen.findByLabelText('Contacto');
    await userEvent.type(contacto, 'Ana');
    await userEvent.click(screen.getByLabelText('Escrituras'));
    await userEvent.keyboard('{Control>}g{/Control}');

    await waitFor(() => {
      expect(calls.find((c) => c.key === 'PUT /api/documentos/7')?.body).toBeDefined();
    });
    const body = calls.find((c) => c.key === 'PUT /api/documentos/7')?.body as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      nroOperacion: 'OP7',
      rutCliente: '12.345.678-5',
      contacto: 'Ana',
      escrituras: true,
      observacionCorreoId: null,
    });
    expect(body).not.toHaveProperty('codigoDespachoCorreo');
    expect(body).not.toHaveProperty('pdfEntrega');
  });

  it('requires the operation number', async () => {
    const { calls } = api();
    renderApp('/documentos/nuevo');

    const [guardar] = await screen.findAllByRole('button', { name: /Guardar/ });
    if (!guardar) throw new Error('no Guardar button');
    await userEvent.click(guardar);
    expect(await screen.findByLabelText('N° operación *')).toHaveAccessibleDescription(
      'Ingrese el N° de operación',
    );
    expect(calls.some((c) => c.key === 'POST /api/documentos')).toBe(false);
  });

  it('opens a new document filled from the dispatch load when the search finds no document', async () => {
    api({
      'GET /api/documentos/buscar': () => ({
        status: 200,
        body: { ...documento, id: null, nroOperacion: 'OP8', contacto: 'Contacto D' },
      }),
    });
    const router = renderApp('/documentos/7');

    // The search field comes first; the form field is "N° operación *".
    const [busqueda] = await screen.findAllByLabelText('N° operación');
    if (!busqueda) throw new Error('no search field');
    await userEvent.type(busqueda, 'OP8');
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/documentos/nuevo');
    });
    expect(await screen.findByRole('heading', { name: 'Nuevo documento' })).toBeInTheDocument();
    expect(screen.getByLabelText('Contacto')).toHaveValue('Contacto D');
  });
});
