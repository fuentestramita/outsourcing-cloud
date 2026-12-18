import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { digitoVerificadorPpu } from '../../shared/lib/ppu';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Zeta' },
  permisos: [
    'clientes.seleccionar',
    'meraTenencia.ver',
    'meraTenencia.editar',
    'meraTenencia.eliminar',
    'reingresoMeraTenencia.ver',
    'reingresoMeraTenencia.editar',
  ],
};

const meraTenencia = {
  id: 80,
  anoFiltro: 2024,
  nroOperacion: 'C100',
  ppu: 'BCDF12',
  ppuDv: '9',
  origen: 'BANCO',
  estadoPrimera: 'INSCRITO',
  nroBienes: '1',
  nroSolicitud: '777',
  nroDocumento: '555',
  fechaSolicitud: '03/02/2024',
  chkRut: true,
  chkEc: false,
  fechaDocumento: '01/02/2024',
  rutPropietario: '11.111.111-1',
  razonSocialPropietario: 'Zeta S.A.',
  lugarDocumentoId: 34,
  notarioId: 43,
  tribunal: '',
  anoCausa: '',
  valorTramita: '0,4',
  valorNotaria: '9999',
  valorAnotacion: '4330',
  tituloMeraTenenciaId: 1,
  calidadMeroTenedorId: 1,
  razonSocialMeroTenedor: 'Arrendatario Uno',
  rutMeroTenedor: '22.222.222-2',
  rutSolicitante: '',
  telefonoSolicitante: '22223333',
  tipoDocumentoId: 2,
  naturalezaDocumentoId: 2,
  fechaIngresoRnvm: '02/02/2024',
  folio: '44',
  estadoId: 3,
  anulaEnvioRegistro: false,
  fechaAnotacion: '05/02/2024',
  fechaRecepcionBanco: '31/01/2024',
  observaciones: 'Nota',
  pdf: 'BCDF12.pdf',
  pdfContrato: 'MC100.pdf',
  correlativo: '12',
  fechaDigitado: '06/02/2024',
  observacionesLimbo: [1],
  enviarRegistro: true,
};

const nueva = {
  ...meraTenencia,
  id: null,
  nroOperacion: '',
  ppu: '',
  ppuDv: '',
  estadoPrimera: '',
  valorNotaria: '',
  valorAnotacion: '4300',
  estadoId: null,
  fechaIngresoRnvm: '',
  fechaAnotacion: '',
  pdf: '',
  pdfContrato: '',
  fechaDigitado: '',
  observacionesLimbo: [],
  enviarRegistro: false,
};

const URL = '/api/mera-tenencia';

function api() {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'POST /api/digitacion': () => ({ status: 201, body: { registro: '1.1.firma' } }),
    [`GET ${URL}/catalogos`]: () => ({
      status: 200,
      body: {
        titulos: [{ id: 1, nombre: 'LEASING' }],
        calidades: [{ id: 1, nombre: 'ARRENDATARIO' }],
        tiposDocumento: [{ id: 2, nombre: 'PRIVADO' }],
        naturalezas: [{ id: 2, nombre: 'CONTRATO' }],
        notarios: [{ id: 43, nombre: 'NOTARIO' }],
        ciudades: [{ id: 34, nombre: 'SANTIAGO' }],
        estados: [{ id: 3, nombre: 'EN PROCESO' }],
        observacionesLimbo: [{ id: 1, texto: 'SIN TIMBRE' }],
        montos: { tramita: ['0,4', '0,15'], notaria: ['3330', '4330'], anotacion: ['4330'] },
      },
    }),
    [`GET ${URL}/nueva`]: () => ({ status: 200, body: nueva }),
    [`GET ${URL}/BCDF12`]: () => ({
      status: 200,
      body: { meraTenencia, desdePrimera: false, productos: ['Mera Tenencia'] },
    }),
    [`GET ${URL}/registro/80`]: () => ({ status: 200, body: meraTenencia }),
    [`GET ${URL}/registro/81`]: () => ({ status: 200, body: { ...meraTenencia, id: 81 } }),
    // Another record of the same plate.
    [`GET ${URL}/registro/85`]: () => ({ status: 200, body: { ...meraTenencia, id: 85 } }),
    [`PUT ${URL}/registro/85`]: () => ({ status: 200, body: { ...meraTenencia, id: 85 } }),
    [`GET ${URL}/PRIM77`]: () => ({
      status: 200,
      body: {
        meraTenencia: { ...nueva, ppu: 'PRIM77', estadoPrimera: 'INSCRITO' },
        desdePrimera: true,
        productos: ['Primera Inscripción'],
      },
    }),
    [`GET ${URL}/registro/80/archivos`]: () => ({
      status: 200,
      body: { pdf: null, pdfContrato: { nombre: 'MC100.pdf', ref: 'ref.contrato' } },
    }),
    [`GET ${URL}/contrato/C100/archivos`]: () => ({
      status: 200,
      body: { ppus: { AAAA11: { nombre: 'PAAAA11.pdf', ref: 'ref.aaaa11' }, BCDF12: null } },
    }),
    [`GET ${URL}/contrato/C100`]: () => ({
      status: 200,
      body: {
        plantilla: { ...nueva, nroOperacion: 'C100' },
        ppus: [
          {
            ppu: 'AAAA11',
            ppuDv: '1',
            estadoPrimera: 'INSCRITO',
            estadoMeraTenencia: '',
            existe: false,
          },
          {
            ppu: 'BCDF12',
            ppuDv: '9',
            estadoPrimera: 'INSCRITO',
            estadoMeraTenencia: 'EN PROCESO',
            existe: true,
          },
          { ppu: '', ppuDv: '', estadoPrimera: '', estadoMeraTenencia: '', existe: false },
        ],
      },
    }),
    [`POST ${URL}/contrato/C100`]: () => ({ status: 201, body: { creadas: 3 } }),
    [`GET ${URL}/nombre-rut/22.222.222-2`]: () => ({
      status: 200,
      body: { nombre: 'Nombre Encontrado' },
    }),
    [`POST ${URL}`]: (body) => ({
      status: 201,
      body: { ...meraTenencia, ...(body as object), id: 81 },
    }),
    [`PUT ${URL}/registro/80`]: () => ({ status: 200, body: meraTenencia }),
    [`POST ${URL}/registro/80/copiar-reingreso`]: () => ({ status: 201, body: { ppu: 'BCDF12' } }),
  });
}

const enviado = (calls: { key: string; body: unknown }[], key: string) =>
  calls.find((c) => c.key === key)?.body;

describe('MeraTenenciaPage', () => {
  it('opens a record by its ID and keeps it after saving, though the plate has several', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    const router = renderApp('/mera-tenencia?id=85');

    expect(await screen.findByLabelText('Fólio')).toBeInTheDocument();
    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `PUT ${URL}/registro/85`)).toMatchObject({ ppu: 'BCDF12' });
    });
    expect(router.state.location.search).toBe('?id=85');
    expect(calls.some((c) => c.key === `GET ${URL}/BCDF12`)).toBe(false);
  });

  it('opens the Mera Tenencia of the plate and saves it without the read-only fields', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/mera-tenencia?ppu=BCDF12');

    expect(await screen.findByRole('heading', { name: 'Mera Tenencia' })).toBeInTheDocument();
    expect(screen.getByLabelText('Estado Primera')).toHaveValue('INSCRITO');
    // Only the PDFs that exist, with their link.
    await waitFor(() => {
      expect(screen.getByLabelText('Pdf Contrato')).toHaveValue('MC100.pdf');
    });
    expect(screen.getByLabelText('Pdf')).toHaveValue('');
    expect(screen.getByRole('button', { name: /Abrir MC100\.pdf/ })).toBeInTheDocument();

    // The "?" of the ASP: the name of the Mero Tenedor from its RUT.
    await user.click(screen.getByRole('button', { name: /Buscar el nombre del Mero Tenedor/ }));
    await waitFor(() => {
      expect(screen.getByLabelText('Nombre/Razon Social Mero Tenedor')).toHaveValue(
        'Nombre Encontrado',
      );
    });

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `PUT ${URL}/registro/80`)).toBeDefined();
    });
    const body = enviado(calls, `PUT ${URL}/registro/80`) as Record<string, unknown>;
    expect(body).toMatchObject({
      ppu: 'BCDF12',
      chkRut: true,
      chkEc: false,
      // A saved amount outside the list is kept.
      valorNotaria: '9999',
      razonSocialMeroTenedor: 'Nombre Encontrado',
      estadoId: 3,
      observacionesLimbo: [1],
    });
    for (const campo of [
      'estadoPrimera',
      'fechaIngresoRnvm',
      'fechaAnotacion',
      'pdf',
      'pdfContrato',
      'fechaDigitado',
      'contrato',
      'nuevas',
    ]) {
      expect(body).not.toHaveProperty(campo);
    }
  });

  it('fills a new one from the Primera Inscripción, with the amounts of the lists', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/mera-tenencia?ppu=PRIM77');

    expect(await screen.findByRole('heading', { name: 'Nueva Mera Tenencia' })).toBeInTheDocument();
    expect(
      await screen.findAllByText(
        'No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Primera Inscripción',
      ),
    ).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar a Reingreso MT/ })).not.toBeInTheDocument();

    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `POST ${URL}`)).toMatchObject({
        ppu: 'PRIM77',
        ppuDv: digitoVerificadorPpu('PRIM77'),
        valorNotaria: '3330',
        valorAnotacion: '4330',
      });
    });
  });

  it('creates the Mera Tenencias of a contract from the marked and typed plates', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/mera-tenencia?contrato=C100');

    expect(
      await screen.findByRole('heading', { name: 'Mera Tenencia — Contrato C100' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Asignar PPU BCDF12 (ya tiene Mera Tenencia)')).toBeDisabled();
    // PDF column: only the plates whose "P<ppu>.pdf" exists.
    expect(await screen.findByRole('button', { name: /PAAAA11\.pdf/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /PBCDF12\.pdf/ })).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Asignar PPU AAAA11'));
    await user.type(screen.getByLabelText('PPU, fila 3'), 'cccc33');
    await user.type(screen.getByLabelText('PPU, fila 4'), 'DDDD44');
    const dv = digitoVerificadorPpu('DDDD44');
    await user.type(screen.getByLabelText('DV, fila 4'), dv === '0' ? '1' : '0');

    await user.keyboard('{Control>}g{/Control}');
    expect(await screen.findByText('Digito Verificador Invalido')).toBeInTheDocument();
    expect(calls.some((c) => c.key === `POST ${URL}/contrato/C100`)).toBe(false);

    await user.clear(screen.getByLabelText('DV, fila 4'));
    await user.type(screen.getByLabelText('DV, fila 4'), dv);
    await user.keyboard('{Control>}g{/Control}');
    await waitFor(() => {
      expect(enviado(calls, `POST ${URL}/contrato/C100`)).toBeDefined();
    });
    const body = enviado(calls, `POST ${URL}/contrato/C100`) as {
      datos: Record<string, unknown>;
      asignar: string[];
      nuevas: { ppu: string; dv: string }[];
    };
    expect(body.asignar).toEqual(['AAAA11']);
    expect(body.nuevas).toEqual([
      { ppu: 'CCCC33', dv: '' },
      { ppu: 'DDDD44', dv },
    ]);
    expect(body.datos).toMatchObject({ nroOperacion: 'C100' });
    expect(body.datos).not.toHaveProperty('ppu');
    expect(await screen.findAllByText('Se crearon 3 Mera Tenencias')).not.toHaveLength(0);
  });

  it('copies to Reingreso MT after confirming', async () => {
    const { calls } = api();
    const user = userEvent.setup();
    renderApp('/mera-tenencia?ppu=BCDF12');

    const [copiar] = await screen.findAllByRole('button', { name: /Copiar a Reingreso MT/ });
    if (!copiar) throw new Error('sin botón Copiar');
    await user.click(copiar);
    await user.click(await screen.findByRole('button', { name: 'Copiar' }));

    await waitFor(() => {
      expect(calls.some((c) => c.key === `POST ${URL}/registro/80/copiar-reingreso`)).toBe(true);
    });
  });
});
