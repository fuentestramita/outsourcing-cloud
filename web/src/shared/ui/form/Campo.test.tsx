import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Campo } from './Campo';

describe('Campo', () => {
  it('links the label, the error and the help to the control', () => {
    render(
      <Campo id="patente" label="Patente" required error="Formato inválido" help="Ej.: ABCD12">
        {(aria) => <input {...aria} />}
      </Campo>,
    );

    const input = screen.getByLabelText(/^Patente/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAccessibleDescription('Formato inválido Ej.: ABCD12');
  });

  it('has no invalid state without an error', () => {
    render(
      <Campo id="x" label="Nombre">
        {(aria) => <input {...aria} />}
      </Campo>,
    );
    const input = screen.getByLabelText('Nombre');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});
