import type { KeyboardEvent } from 'react';

const FIELDS =
  'input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

function moveToNextField(event: KeyboardEvent<HTMLFormElement>): void {
  if (event.key !== 'Enter' || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) {
    return;
  }
  if (event.nativeEvent.isComposing) return;
  const target = event.target;
  // Only text inputs: textarea keeps its new line, buttons keep their action.
  if (!(target instanceof HTMLInputElement)) return;
  // An open list (Select, DatePicker) uses Enter to choose an option.
  if (target.getAttribute('aria-expanded') === 'true') return;

  const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FIELDS)).filter(
    (field) => field.tabIndex >= 0,
  );
  const next = fields[fields.indexOf(target) + 1];
  // On the last field Enter submits the form as usual.
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/**
 * Enter moves to the next field (CLAUDE.md §7.1 rule 7), except in textareas, buttons, open
 * lists and the last field. Use it as the form's `onKeyDown`.
 */
export function useEnterAsTab(): (event: KeyboardEvent<HTMLFormElement>) => void {
  return moveToNextField;
}
