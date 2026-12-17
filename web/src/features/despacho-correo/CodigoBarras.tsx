import { barrasCode39 } from '../../shared/lib/code39';
import styles from './despacho-correo.module.css';

/** Code 39 barcode drawn as SVG, with the code readable under it (as the HC font). */
export function CodigoBarras({ codigo }: { codigo: string }) {
  const resultado = barrasCode39(codigo);
  if (!resultado) return <span className={styles.codigoTexto}>({codigo})</span>;
  return (
    <figure className={styles.codigoBarras}>
      <svg
        viewBox={`0 0 ${String(resultado.largo)} 40`}
        width={resultado.largo * 1.4}
        height={48}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Código de barras ${codigo}`}
      >
        {resultado.barras.map((barra) => (
          <rect key={barra.x} x={barra.x} y={0} width={barra.ancho} height={40} fill="#000000" />
        ))}
      </svg>
      <figcaption className={styles.codigoTexto}>{codigo}</figcaption>
    </figure>
  );
}
