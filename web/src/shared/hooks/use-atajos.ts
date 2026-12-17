import { useEffect, useRef } from 'react';

export type Atajo = 'Ctrl+G' | 'F3' | 'Escape';

function atajoDe(event: KeyboardEvent): Atajo | undefined {
  if (event.key === 'F3') return 'F3';
  if (event.key === 'Escape') return 'Escape';
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'g') return 'Ctrl+G';
  return undefined;
}

/**
 * Screen shortcuts (CLAUDE.md §7.1 rule 7): Ctrl+G save, F3 search, Esc cancel. Esc is left to an
 * open dialog or list, which use it to close themselves.
 */
export function useAtajos(acciones: Partial<Record<Atajo, () => void>>): void {
  const ref = useRef(acciones);
  useEffect(() => {
    ref.current = acciones;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const atajo = atajoDe(event);
      const accion = atajo ? ref.current[atajo] : undefined;
      if (!atajo || !accion || event.defaultPrevented) return;
      if (atajo === 'Escape') {
        const target = event.target instanceof Element ? event.target : null;
        if (
          target?.closest('[role="dialog"]') ||
          target?.getAttribute('aria-expanded') === 'true'
        ) {
          return;
        }
        if (
          document.querySelector(
            '.ant-modal-wrap, .ant-select-dropdown:not(.ant-select-dropdown-hidden)',
          )
        ) {
          return;
        }
      }
      event.preventDefault();
      accion();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
