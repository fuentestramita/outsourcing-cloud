import type { ReactNode } from 'react';
import styles from './form.module.css';

/** Accessibility attributes the control inside a `Campo` must receive. */
export interface ControlAria {
  id: string;
  'aria-invalid': boolean | undefined;
  'aria-describedby': string | undefined;
  'aria-required': boolean | undefined;
}

export interface CampoProps {
  id: string;
  label: string;
  required?: boolean;
  /** Validation message shown under the control. */
  error?: string | undefined;
  help?: string;
  children: (aria: ControlAria) => ReactNode;
}

/**
 * Label on the left, control, error and help (CLAUDE.md §7.1 rule 4). Every screen builds its
 * fields with this component or with the `Campo*` controls that use it.
 */
export function Campo({ id, label, required = false, error, help, children }: CampoProps) {
  const errorId = `${id}-error`;
  const helpId = `${id}-ayuda`;
  const describedBy = [error ? errorId : undefined, help ? helpId : undefined]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.campo}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && (
          <span className={styles.required} aria-hidden="true">
            {' *'}
          </span>
        )}
      </label>
      <div className={styles.control}>
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy || undefined,
          'aria-required': required || undefined,
        })}
        {error && (
          <div id={errorId} className={styles.error}>
            {error}
          </div>
        )}
        {help && (
          <div id={helpId} className={styles.help}>
            {help}
          </div>
        )}
      </div>
    </div>
  );
}
