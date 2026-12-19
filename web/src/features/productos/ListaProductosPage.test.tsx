import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { filtrosApi, filtrosDe, leerConsulta } from './consulta-url';
import { rutaFormularioProducto } from './ruta-formulario';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Prueba' },
  permisos: ['clientes.seleccionar', 'productos.ver', 'productos.editar', 'productos.eliminar'],
};

const pagina = (vista = 'M') => ({
  vista,
  columnas: [
    { titulo: 'Origen' },
    { titulo: 'PPU', abreFormulario: true },
    { titulo: 'Valor Anotación', tipo: 'monto' },
    { titulo: 'PDF', tipo: 'pdf' },
  ],
  items: [
    {
      id: 9,
      registro: { producto: 'M', ppu: 'BCDF12' },
      celdas: ['BANCO', 'BCDF12-3', '7.000', 'BCDF12.pdf'],
      enlaces: { 3: { nombre: 'BCDF12.pdf', ref: 'ref-9' } },
    },
    {
      id: 8,
      registro: { producto: 'P', ppu: 'GHJK34' },
      celdas: ['', 'GHJK34-5', '0', 'GHJK34.pdf'],
      enlaces: {},
    },
  ],
  total: 2,
  page: 1,
  pageSize: 120,
});

function api(conSesion = sesion, vista = 'M') {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: conSesion }),
    'POST /api/digitacion': () => ({ status: 200, body: { registro: 'r' } }),
    'GET /api/productos/estados': () => ({
      status: 200,
      body: { items: [{ id: 3, nombre: 'Inscrita' }] },
    }),
    'GET /api/productos': () => ({ status: 200, body: pagina(vista) }),
    'POST /api/productos/eliminar': () => ({ status: 200, body: { eliminados: 1 } }),
    'POST /api/productos/asignar': () => ({ status: 200, body: { asignados: 2 } }),
  });
}

const busquedas = (calls: { key: string; search: string }[]) =>
  calls.filter((c) => c.key === 'GET /api/productos').map((c) => c.search);

describe('ListaProductosPage', () => {
  it('shows the columns sent by the API and registers the screen', async () => {
    const { calls } = api();
    renderApp('/productos?producto=M');

    expect(await screen.findByText('BCDF12-3')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Valor Anotación' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Abrir BCDF12\.pdf/ })).toBeInTheDocument();
    // Without the file, the cell is empty.
    expect(screen.queryByText('GHJK34.pdf')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /GHJK34/ })).not.toBeInTheDocument();
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument();
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /PRETT/ })).not.toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/digitacion')).toBe(true);
  });

  it('links the plate to the form of its product only with its permission', async () => {
    api({ ...sesion, permisos: [...sesion.permisos, 'meraTenencia.ver'] });
    renderApp('/productos?producto=M');

    expect(await screen.findByRole('link', { name: 'BCDF12-3' })).toHaveAttribute(
      'href',
      '/mera-tenencia?id=9',
    );
    expect(screen.getByText('GHJK34-5')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'GHJK34-5' })).not.toBeInTheDocument();
  });

  it('sends the filters to the API and keeps them in the URL', async () => {
    const { calls } = api();
    const router = renderApp('/productos');

    await userEvent.type(await screen.findByLabelText('PPU'), 'bcdf12');
    await userEvent.type(screen.getByLabelText('Correlativo desde'), '4');
    await userEvent.type(screen.getByLabelText('Origen'), 'BANCO');
    await userEvent.click(screen.getByLabelText('TAG'));
    await userEvent.keyboard('{F3}');

    await waitFor(() => {
      expect(router.state.location.search).toBe(
        '?ppu=BCDF12&tag=true&correlativoDesde=4&origen=BANCO',
      );
    });
    await waitFor(() => {
      const ultima = new URLSearchParams(busquedas(calls).at(-1));
      expect(ultima.get('ppu')).toBe('BCDF12');
      expect(ultima.get('page')).toBe('1');
      expect(ultima.get('pageSize')).toBe('120');
    });
    expect(await screen.findByRole('button', { name: /Exportar PRETT a Excel/ })).toBeVisible();
  });

  it('asks for the start date when only the end is typed', async () => {
    const { calls } = api();
    renderApp('/productos');

    await userEvent.type(await screen.findByLabelText('Digitación hasta'), '01032025');
    await userEvent.keyboard('{F3}');

    expect(await screen.findByText('Ingrese la fecha inicial')).toBeInTheDocument();
    expect(busquedas(calls)).toHaveLength(1);
  });

  it('deletes the marked rows after confirming', async () => {
    const { calls } = api();
    renderApp('/productos?producto=M');

    await screen.findByText('BCDF12-3');
    await userEvent.click(screen.getByLabelText('Marcar registro 9'));
    await userEvent.click(screen.getByRole('button', { name: /Eliminar marcados \(1\)/ }));
    const dialogo = await screen.findByRole('dialog');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(calls.find((c) => c.key === 'POST /api/productos/eliminar')?.body).toEqual({
        ids: [9],
      });
    });
    expect((await screen.findAllByText('Se eliminaron 1 registro(s)')).length).toBeGreaterThan(0);
  });

  it('assigns to every row of the applied filters', async () => {
    const { calls } = api();
    renderApp('/productos?producto=M&anos=todos');

    await screen.findByText('BCDF12-3');
    await userEvent.click(screen.getByRole('button', { name: /Asignar automáticamente/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('se modificarán 2 registros');

    await userEvent.click(within(dialogo).getByRole('button', { name: /Asignar a 2/ }));
    expect(
      await within(dialogo).findByText('Marque o escriba al menos un dato para asignar'),
    ).toBeInTheDocument();

    await userEvent.click(within(dialogo).getByLabelText('Fecha Anotación'));
    await userEvent.type(within(dialogo).getByLabelText('SLA'), 'S1');
    await userEvent.click(within(dialogo).getByRole('button', { name: /Asignar a 2/ }));

    await waitFor(() => {
      expect(calls.find((c) => c.key === 'POST /api/productos/asignar')?.body).toMatchObject({
        filtros: { producto: 'M', anos: 'todos' },
        datos: { fechaAnotacion: true, sla: 'S1', anoFiltro: 'mantener', estado: null },
      });
    });
  });

  it('hides delete and assign without the permissions, and for Despacho Correo', async () => {
    api({ ...sesion, permisos: ['clientes.seleccionar', 'productos.ver'] });
    renderApp('/productos');
    await screen.findByText('BCDF12-3');
    expect(screen.queryByRole('button', { name: /Asignar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar marcados/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Marcar registro 9')).not.toBeInTheDocument();
  });

  it('has no assign nor delete for Despacho Correo', async () => {
    api(sesion, 'C');
    renderApp('/productos?producto=C');
    await screen.findByText('BCDF12-3');
    expect(screen.queryByRole('button', { name: /Asignar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar marcados/ })).not.toBeInTheDocument();
  });
});

describe('rutaFormularioProducto', () => {
  const ruta = (producto: string, ppu = 'BCDF12') =>
    rutaFormularioProducto({ id: 9, registro: { producto, ppu } }, () => true);

  it('opens each record as its form searches it', () => {
    expect(ruta('P')).toBe('/primera-inscripcion?id=9');
    expect(ruta('T')).toBe('/transferencia?ppu=BCDF12&registro=9');
    expect(ruta('B')).toBe('/transferencia-banco?ppu=BCDF12&registro=9');
    expect(ruta('D')).toBe('/reingreso-mera-tenencia?ppu=BCDF12&registro=9');
    // As the ASP, by ID even without a plate.
    expect(ruta('M', '')).toBe('/mera-tenencia?id=9');
    expect(ruta('A', '')).toBeNull();
    expect(ruta('C')).toBeNull();
  });
});

describe('consulta-url', () => {
  const hoy = new Date(2026, 5, 1);

  it('leaves the defaults out of the URL', () => {
    const filtros = filtrosDe(new URLSearchParams(), hoy);
    expect(filtrosApi(filtros, hoy)).toEqual({});
    expect(filtrosApi({ ...filtros, anos: ['2025', 'todos'], estados: ['3', '4'] }, hoy)).toEqual({
      anos: 'todos',
      estados: '3,4',
    });
    expect(filtrosApi({ ...filtros, rut: '11.111.111-1' }, hoy)).toEqual({ rut: '111111111' });
  });

  it('ignores invalid filters in the URL', () => {
    expect(leerConsulta(new URLSearchParams('ppu=x$y&page=0&pageSize=7'), hoy)).toEqual({
      filtros: {},
      page: 1,
      pageSize: 120,
    });
    expect(
      leerConsulta(new URLSearchParams('producto=P&anos=2024,2025&chkF88=true'), hoy).filtros,
    ).toEqual({ producto: 'P', anos: '2024,2025', chkF88: 'true' });
  });
});
