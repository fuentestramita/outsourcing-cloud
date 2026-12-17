import type { ReactNode } from 'react';
import styles from './form.module.css';

interface GrupoCamposProps {
  legend: string;
  /** One field under the other, in the order given (fields side by side go in a `FilaCampos`). */
  unaColumna?: boolean;
  children: ReactNode;
}

/** Titled group of fields: a native fieldset whose fields wrap into columns (CLAUDE.md §7.1). */
export function GrupoCampos({ legend, unaColumna = false, children }: GrupoCamposProps) {
  return (
    <fieldset className={styles.grupo}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={unaColumna ? `${styles.campos} ${styles.unaColumna}` : styles.campos}>
        {children}
      </div>
    </fieldset>
  );
}

/** Fields on the same line inside a one-column group; they stack on narrow screens. */
export function FilaCampos({ children }: { children: ReactNode }) {
  return <div className={styles.fila}>{children}</div>;
}
