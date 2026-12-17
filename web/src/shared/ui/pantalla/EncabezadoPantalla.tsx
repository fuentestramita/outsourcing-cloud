import type { ReactNode } from 'react';
import styles from './pantalla.module.css';

interface BarraAccionesProps {
  /** Top bar (under the menu) or bottom bar (after the content). Both show the same buttons. */
  posicion: 'superior' | 'inferior';
  children: ReactNode;
}

/** Screen buttons, aligned to the right. Each screen shows the same bar above and below. */
export function BarraAcciones({ posicion, children }: BarraAccionesProps) {
  return (
    <div
      className={posicion === 'superior' ? styles.barraSuperior : styles.barraInferior}
      role="toolbar"
      aria-label={posicion === 'superior' ? 'Acciones de la pantalla' : 'Acciones (final)'}
    >
      {children}
    </div>
  );
}

interface EncabezadoPantallaProps {
  titulo: string;
  ayuda: string;
  /** Screen buttons (Nuevo, Guardar, Eliminar, Buscar), the main one in accent colour. */
  acciones?: ReactNode;
}

/** Top button bar, the screen's single h1 and a help line (CLAUDE.md §7.1, screen structure). */
export function EncabezadoPantalla({ titulo, ayuda, acciones }: EncabezadoPantallaProps) {
  return (
    <>
      {acciones && <BarraAcciones posicion="superior">{acciones}</BarraAcciones>}
      <h1 className={styles.titulo}>{titulo}</h1>
      <p className={styles.ayuda}>{ayuda}</p>
    </>
  );
}
