import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { rutEnCasillas } from './formatos';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'primeraInscripcion.ver', 'transferencia.ver'],
};

const notario = {
  id: 2,
  nombre: 'Notario Uno',
  apellidoPaterno: 'PATERNO',
  apellidoMaterno: 'MATERNO',
  nombres: 'NOMBRES',
  calle: 'CALLE',
  numero: '1',
  complemento: '',
  telefono: '3',
  ciudad: 'SANTIAGO',
  rut: '1-9',
};

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/impresos/solicitudPrimeraInscripcion/77': () => ({
      status: 200,
      body: {
        documento: 'solicitudPrimeraInscripcion',
        campos: { tipoVehiculo: 'CAMIONETA', precioVenta: '1.000', rutAdquirente: '97004000-5' },
        notarios: [],
        notarioId: null,
      },
    }),
    'GET /api/impresos/tgr23/88': () => ({
      status: 200,
      body: {
        documento: 'tgr23',
        campos: { impuesto: '45.000' },
        notarios: [notario],
        notarioId: null,
      },
    }),
    'GET /api/impresos/alzamiento/66': () => ({
      status: 200,
      body: {
        documento: 'alzamiento',
        campos: { ppu: 'TBGH90', razonSocialVendedor: 'BANCO ZETA', tipoVehiculo: 'CAMIONETA' },
        notarios: [],
        notarioId: null,
      },
    }),
    'GET /api/impresos/solicitudMeraTenencia/55': () => ({
      status: 200,
      body: {
        documento: 'solicitudMeraTenencia',
        campos: { ppu: 'VJKD84', total: '3.330', observaciones: 'DEL REGISTRO' },
        notarios: [],
        notarioId: null,
      },
    }),
    'GET /api/impresos/solicitudAlzamiento/99': () => ({
      status: 404,
      body: { error: { code: 'NOT_FOUND', message: 'No hay datos para imprimir' } },
    }),
  });
}

describe('ImprimirFormularioPage', () => {
  it('places the values over the official form and prints the typed observations', async () => {
    api();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/impresos/solicitudPrimeraInscripcion/77');

    expect(
      await screen.findByRole('heading', { name: 'Solicitud de Primera Inscripción' }),
    ).toBeInTheDocument();
    expect(screen.getByText('CAMIONETA')).toHaveStyle({ top: '212px', left: '50px' });
    expect(screen.getByText('1.000')).toHaveStyle({ top: '1070px', left: '70px' });
    expect(screen.getByText('X')).toBeInTheDocument();
    expect(document.querySelector('main img')).toHaveAttribute(
      'src',
      '/api/impresos/fondos/solicitud.jpg',
    );

    await userEvent.type(screen.getByRole('textbox', { name: 'Observaciones' }), 'Revisar');
    expect(screen.getAllByText('Revisar')).not.toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(imprimir).toHaveBeenCalledOnce();
  });

  it('prints the notary chosen in the TGR23', async () => {
    api();
    renderApp('/impresos/tgr23/88');

    expect(await screen.findAllByText('45.000')).toHaveLength(2);
    expect(screen.queryByText('PATERNO')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Notario'), 'Notario Uno');
    expect(screen.getByText('PATERNO')).toHaveStyle({ top: '380px', left: '30px' });
  });

  it('prints the Alzamiento form solicitud with the client as seller and the PPU in boxes', async () => {
    api();
    renderApp('/impresos/alzamiento/66');
    expect(await screen.findByText('BANCO ZETA')).toHaveStyle({ top: '280px', left: '280px' });
    expect(screen.getByText('T')).toHaveStyle({ top: '35px', left: '535px' });
    expect(screen.getByText('4.300.-')).toBeInTheDocument();
  });

  it('shows the Mera Tenencia solicitud and remembers the last observations, as the ASP', async () => {
    api();
    localStorage.removeItem('tramita.observacionMeraTenencia');
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderApp('/impresos/solicitudMeraTenencia/55');

    expect(
      await screen.findByRole('heading', { name: 'SOLICITUD DE ANOTACION TITULO MERA TENENCIA' }),
    ).toBeInTheDocument();
    expect(screen.getByText('VJKD84')).toBeInTheDocument();
    expect(screen.getByText('3.330', { selector: 'dd' })).toBeInTheDocument();
    const observaciones = screen.getByRole('textbox', { name: 'Observaciones :' });
    expect(observaciones).toHaveValue('DEL REGISTRO');

    await userEvent.clear(observaciones);
    await userEvent.type(observaciones, 'OTRA');
    await userEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(imprimir).toHaveBeenCalledOnce();
    expect(localStorage.getItem('tramita.observacionMeraTenencia')).toBe('OTRA');
    localStorage.removeItem('tramita.observacionMeraTenencia');
  });

  it('says when there is nothing to print', async () => {
    api();
    renderApp('/impresos/solicitudAlzamiento/99');
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay datos para imprimir');
  });

  it('spaces the RUT one character per box, as the ASP', () => {
    expect(rutEnCasillas('97004000-5', [5, 5, 5, 5, 4, 3, 4, 5, 5])).toBe(
      '9\u00a0\u00a0\u00a0\u00a0\u00a07\u00a0\u00a0\u00a0\u00a0\u00a00\u00a0\u00a0\u00a0\u00a0\u00a00\u00a0\u00a0\u00a0\u00a0\u00a04\u00a0\u00a0\u00a0\u00a00\u00a0\u00a0\u00a00\u00a0\u00a0\u00a0\u00a00\u00a0\u00a0\u00a0\u00a0\u00a0-\u00a0\u00a0\u00a0\u00a0\u00a05',
    );
    expect(rutEnCasillas('', [5])).toBe('');
  });
});
