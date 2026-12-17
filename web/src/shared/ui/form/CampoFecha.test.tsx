import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { CampoFecha } from './CampoFecha';

function Formulario({ inicial = '', readOnly }: { inicial?: string; readOnly?: boolean }) {
  const { control } = useForm({ defaultValues: { fecha: inicial } });
  return (
    <form>
      <CampoFecha control={control} name="fecha" label="Fecha depósito" readOnly={readOnly} />
    </form>
  );
}

describe('CampoFecha', () => {
  it('masks what is typed as dd/mm/aaaa', async () => {
    render(<Formulario />);
    const input = screen.getByLabelText('Fecha depósito');
    await userEvent.type(input, '01032025');
    expect(input).toHaveValue('01/03/2025');
    expect(input).toHaveAttribute('placeholder', 'dd/mm/aaaa');
  });

  it('opens the calendar with its button and fills today with "Hoy"', async () => {
    render(<Formulario />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir calendario de Fecha depósito' }),
    );
    expect(screen.getByLabelText('Fecha depósito')).toHaveAttribute('aria-expanded', 'true');
    expect(
      await screen.findByRole('dialog', { name: 'Calendario de Fecha depósito' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hoy' }));
    const input = screen.getByLabelText('Fecha depósito');
    expect(input).toHaveValue(dayjs().format('DD/MM/YYYY'));
    expect(input).toHaveFocus();
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('chooses a day of the month of the typed date', async () => {
    render(<Formulario inicial="10/03/2025" />);
    const input = screen.getByLabelText('Fecha depósito');
    input.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByTitle('2025-03-15'));
    expect(input).toHaveValue('15/03/2025');
  });

  it('closes the calendar with Esc and keeps the value', async () => {
    render(<Formulario inicial="10/03/2025" />);
    const input = screen.getByLabelText('Fecha depósito');
    input.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await userEvent.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('10/03/2025');
  });

  it('closes the calendar with a click outside it', async () => {
    render(<Formulario />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir calendario de Fecha depósito' }),
    );
    expect(screen.getByLabelText('Fecha depósito')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(document.body);
    expect(screen.getByLabelText('Fecha depósito')).toHaveAttribute('aria-expanded', 'false');
  });

  it('has no calendar when it is read-only', () => {
    render(<Formulario inicial="10/03/2025" readOnly />);
    expect(screen.getByLabelText('Fecha depósito')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: /calendario/ })).not.toBeInTheDocument();
  });
});
