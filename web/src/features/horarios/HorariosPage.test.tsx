import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, sesionDePrueba } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { opcionesHora } from './schemas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sesion = {
  ...sesionDePrueba,
  permisos: ['clientes.seleccionar', 'horarios.ver', 'horarios.editar'],
};

const usuarios = [
  {
    id: 5,
    usuario: '11.111.111-1',
    nombre: 'Usuario Uno',
    horaInicio: '08:00:00',
    horaFin: '23:59:59',
    dias: [true, true, true, true, true, false, false],
  },
  {
    id: 7,
    usuario: '44.444.444-4',
    nombre: 'Usuario Dos',
    horaInicio: '09:30:00',
    horaFin: '18:00:00',
    dias: [true, false, false, false, false, false, false],
  },
];

function api(
  lista: { status: number; body: unknown } = { status: 200, body: { items: usuarios } },
) {
  return fakeApi({
    'GET /api/auth/me': () => ({ status: 200, body: sesion }),
    'GET /api/horarios': () => lista,
    'PUT /api/horarios/7': () => ({ status: 204, body: undefined }),
  });
}

/** Guardar appears in the top and the bottom bar: the top one. */
const botonGuardar = () => {
  const [boton] = screen.getAllByRole('button', { name: /Guardar/ });
  if (!boton) throw new Error('no Guardar button');
  return boton;
};

async function elegirUsuario(nombre: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /^Usuario/ }));
  await userEvent.click(await screen.findByTitle(nombre));
}

describe('HorariosPage', () => {
  it('shows the schedule of the chosen user and saves the changes', async () => {
    const { calls } = api();
    renderApp('/horarios');

    await elegirUsuario('Usuario Dos');
    const dias = screen.getByRole('group', { name: 'Días Acceso' });
    expect(dias).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Lunes' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Martes' })).not.toBeChecked();
    expect(screen.getByTitle('09:30')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Martes' }));
    await userEvent.click(botonGuardar());

    await waitFor(() => {
      expect(calls.some((c) => c.key === 'PUT /api/horarios/7')).toBe(true);
    });
    expect(calls.find((c) => c.key === 'PUT /api/horarios/7')?.body).toEqual({
      horaInicio: '09:30:00',
      horaFin: '18:00:00',
      dias: [true, true, false, false, false, false, false],
    });
  });

  it('asks for a user before saving', async () => {
    const { calls } = api();
    renderApp('/horarios');

    await screen.findByRole('combobox', { name: /^Usuario/ });
    await userEvent.click(botonGuardar());

    expect(await screen.findByText('Seleccione un usuario')).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('shows the error when the users cannot be loaded', async () => {
    api({ status: 403, body: { error: { code: 'FORBIDDEN', message: 'No tiene permiso' } } });
    renderApp('/horarios');

    expect(await screen.findByText(/No se pudieron cargar los usuarios/)).toBeInTheDocument();
  });
});

describe('opcionesHora', () => {
  it('offers every half hour, the end of the day only as end hour, and a stored odd hour', () => {
    expect(opcionesHora(false, '')).toHaveLength(48);
    expect(opcionesHora(true, '').at(-1)).toEqual({ value: '23:59:59', label: '23:59:59' });
    expect(opcionesHora(false, '08:15:00').map((o) => o.value)).toContain('08:15:00');
  });
});
