import { Tooltip } from 'antd';
import { formatoNumero } from '../../shared/lib/numero';
import styles from './reporte-gestion.module.css';
import { COLUMNAS } from './columnas';
import type { Conteos } from './schemas';

interface GraficoConteosProps {
  titulo: string;
  conteos: Conteos;
}

/**
 * Horizontal bars of a product's totals (the ASP drew one chart per product). One series, so no
 * legend: each row carries its name and figure in text, and the table beside it is the data view.
 */
export function GraficoConteos({ titulo, conteos }: GraficoConteosProps) {
  const maximo = Math.max(...COLUMNAS.map((c) => conteos[c.clave]));
  return (
    <figure className={styles.grafico}>
      <figcaption className={styles.tituloGrafico}>{titulo}</figcaption>
      <ul className={styles.barras}>
        {COLUMNAS.map(({ clave, titulo: nombre }) => {
          const valor = conteos[clave];
          const ancho = maximo > 0 ? (valor / maximo) * 100 : 0;
          return (
            <Tooltip key={clave} title={`${nombre}: ${formatoNumero(valor)}`} placement="top">
              <li className={styles.filaBarra}>
                <span className={styles.nombreBarra}>{nombre}</span>
                <span className={styles.pista} aria-hidden="true">
                  <span className={styles.barra} style={{ width: `${String(ancho)}%` }} />
                </span>
                <span className={styles.valorBarra}>{formatoNumero(valor)}</span>
              </li>
            </Tooltip>
          );
        })}
      </ul>
    </figure>
  );
}
