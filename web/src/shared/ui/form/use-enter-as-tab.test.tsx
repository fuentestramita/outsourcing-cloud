import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useEnterAsTab } from './use-enter-as-tab';

function Formulario({ onSubmit }: { onSubmit: () => void }) {
  const onKeyDown = useEnterAsTab();
  return (
    <form
      onKeyDown={onKeyDown}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input aria-label="uno" />
      <textarea aria-label="nota" />
      <input aria-label="lista" aria-expanded="true" />
      <input aria-label="deshabilitado" disabled />
      <input aria-label="último" />
      <button type="submit">Guardar</button>
    </form>
  );
}

describe('useEnterAsTab', () => {
  it('moves from a text field to the next field, skipping disabled ones', () => {
    render(<Formulario onSubmit={vi.fn()} />);
    screen.getByLabelText('uno').focus();
    fireEvent.keyDown(screen.getByLabelText('uno'), { key: 'Enter' });
    expect(screen.getByLabelText('nota')).toHaveFocus();
  });

  it('leaves Enter alone in textareas and open lists', () => {
    render(<Formulario onSubmit={vi.fn()} />);
    for (const name of ['nota', 'lista']) {
      const field = screen.getByLabelText(name);
      field.focus();
      const notCancelled = fireEvent.keyDown(field, { key: 'Enter' });
      expect(notCancelled).toBe(true);
      expect(field).toHaveFocus();
    }
  });

  it('does not intercept Enter on the last field', () => {
    render(<Formulario onSubmit={vi.fn()} />);
    const last = screen.getByLabelText('último');
    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Enter' })).toBe(true);
  });
});
